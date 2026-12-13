"""Authentication: register / login (JWT), password reset, e-mail verification, TOTP two-factor."""
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import config, models, schemas, services
from ..database import get_db
from ..models import utcnow
from ..security import (
    auth_limiter, client_key, create_access_token, hash_password, hash_token, new_token,
    new_totp_secret, otpauth_uri, password_problem, verify_password, verify_totp,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

# Verified against when the e-mail is unknown so response time doesn't reveal which accounts exist.
_DUMMY_HASH = hash_password("not-a-real-password-1")


def _issue(user: models.User) -> schemas.TokenOut:
    return schemas.TokenOut(access_token=create_access_token(user.id, user.password_hash), user=schemas.UserOut.model_validate(user))


def _make_token(db: Session, user: models.User, kind: str, ttl: timedelta) -> str:
    raw, hashed = new_token()
    db.add(models.AuthToken(user_id=user.id, kind=kind, token_hash=hashed, expires_at=utcnow() + ttl))
    return raw


def _consume(db: Session, raw: str, kind: str) -> models.AuthToken:
    t = db.scalar(select(models.AuthToken).where(
        models.AuthToken.token_hash == hash_token(raw), models.AuthToken.kind == kind))
    if not t or t.used_at is not None or t.expires_at < utcnow():
        raise HTTPException(400, "This link is invalid or has expired")
    return t


@router.post("/register", response_model=schemas.TokenOut, status_code=201)
def register(body: schemas.RegisterIn, request: Request, db: Session = Depends(get_db)):
    auth_limiter.check(client_key(request, "register"))
    problem = password_problem(body.password)
    if problem:
        raise HTTPException(422, problem)
    if db.scalar(select(models.User).where(models.User.email == body.email)):
        raise HTTPException(409, "An account with this email already exists")
    user = models.User(
        name=body.name, email=body.email, password_hash=hash_password(body.password),
        avatar_url=f"https://i.pravatar.cc/150?u={body.email}", is_host=body.is_host,
    )
    db.add(user)
    db.flush()
    raw = _make_token(db, user, "verify", timedelta(hours=24))
    services.notify(db, user.id, "account", "Welcome to Stayly - please verify your email",
                    "Confirm your email address to unlock verified-profile badges.",
                    link=f"/verify-email?token={raw}", email=True)
    db.commit()
    return _issue(user)


@router.post("/login", response_model=schemas.TokenOut)
def login(body: schemas.LoginIn, request: Request, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    auth_limiter.check(client_key(request, email))
    user = db.scalar(select(models.User).where(models.User.email == email))
    ok = verify_password(body.password, user.password_hash if user else _DUMMY_HASH)
    if not user or not ok:
        raise HTTPException(401, "Incorrect email or password")
    if user.is_suspended:
        raise HTTPException(403, "This account has been suspended")
    if user.totp_enabled:
        if not body.otp:
            raise HTTPException(401, "otp_required")
        if not verify_totp(user.totp_secret or "", body.otp):
            raise HTTPException(401, "That code is incorrect or has expired")
    return _issue(user)


@router.get("/me", response_model=schemas.UserOut)
def me(user: models.User = Depends(services.current_user)):
    return user


@router.post("/change-password", response_model=schemas.MessageOut)
def change_password(body: schemas.ChangePasswordIn, request: Request, db: Session = Depends(get_db),
                    user: models.User = Depends(services.current_user)):
    auth_limiter.check(client_key(request, f"chpw:{user.id}"))   # stops guessing the current password
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(400, "Your current password is incorrect")
    problem = password_problem(body.new_password)
    if problem:
        raise HTTPException(422, problem)
    user.password_hash = hash_password(body.new_password)
    services.notify(db, user.id, "account", "Your password was changed",
                    "If this wasn't you, reset your password right away.", email=True)
    db.commit()
    # every older token is now invalid; hand this device a fresh one so the user stays signed in here
    return schemas.MessageOut(message="Password updated",
                              access_token=create_access_token(user.id, user.password_hash))


@router.post("/forgot-password", response_model=schemas.MessageOut)
def forgot_password(body: schemas.ForgotPasswordIn, request: Request, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    auth_limiter.check(client_key(request, "forgot:" + email))
    user = db.scalar(select(models.User).where(models.User.email == email))
    dev_token = None
    if user:
        raw = _make_token(db, user, "reset", timedelta(minutes=30))
        # "Send" the e-mail (written to the stayly.email log in this demo)
        services.email_log.info("PASSWORD RESET for %s -> /reset-password?token=%s", email, raw)
        db.commit()
        if config.EXPOSE_DEV_TOKENS:
            dev_token = raw
    # same answer whether or not the account exists
    return schemas.MessageOut(message="If an account exists for that email, a reset link has been sent.",
                              dev_token=dev_token)


@router.post("/reset-password", response_model=schemas.MessageOut)
def reset_password(body: schemas.ResetPasswordIn, request: Request, db: Session = Depends(get_db)):
    auth_limiter.check(client_key(request, "reset"))
    problem = password_problem(body.new_password)
    if problem:
        raise HTTPException(422, problem)
    t = _consume(db, body.token, "reset")
    user = db.get(models.User, t.user_id)
    user.password_hash = hash_password(body.new_password)
    t.used_at = utcnow()
    services.notify(db, user.id, "account", "Your password was reset", "You can now log in with your new password.", email=True)
    db.commit()
    return schemas.MessageOut(message="Password reset. You can log in now.")


@router.post("/verify-email", response_model=schemas.MessageOut)
def verify_email(body: schemas.VerifyEmailIn, db: Session = Depends(get_db)):
    t = _consume(db, body.token, "verify")
    user = db.get(models.User, t.user_id)
    user.email_verified = True
    t.used_at = utcnow()
    db.commit()
    return schemas.MessageOut(message="Email verified")


@router.post("/resend-verification", response_model=schemas.MessageOut)
def resend_verification(db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    if user.email_verified:
        return schemas.MessageOut(message="Your email is already verified")
    raw = _make_token(db, user, "verify", timedelta(hours=24))
    services.notify(db, user.id, "account", "Verify your email address", "Use this link to confirm your email.",
                    link=f"/verify-email?token={raw}", email=True)
    db.commit()
    return schemas.MessageOut(message="Verification link sent - check your notifications",
                              dev_token=raw if config.EXPOSE_DEV_TOKENS else None)


# ------------------------------------------------------------------ two-factor (TOTP)
@router.post("/2fa/setup", response_model=schemas.TotpSetupOut)
def totp_setup(db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    if user.totp_enabled:
        raise HTTPException(409, "Two-factor authentication is already enabled")
    user.totp_secret = new_totp_secret()
    db.commit()
    return schemas.TotpSetupOut(secret=user.totp_secret, otpauth_uri=otpauth_uri(user.totp_secret, user.email))


@router.post("/2fa/enable", response_model=schemas.UserOut)
def totp_enable(body: schemas.TotpCodeIn, db: Session = Depends(get_db),
                user: models.User = Depends(services.current_user)):
    if not user.totp_secret:
        raise HTTPException(400, "Start setup first")
    if not verify_totp(user.totp_secret, body.code):
        raise HTTPException(400, "That code is incorrect or has expired")
    user.totp_enabled = True
    services.notify(db, user.id, "account", "Two-factor authentication enabled", email=True)
    db.commit()
    return user


@router.post("/2fa/disable", response_model=schemas.UserOut)
def totp_disable(body: schemas.TotpDisableIn, db: Session = Depends(get_db),
                 user: models.User = Depends(services.current_user)):
    if not user.totp_enabled:
        raise HTTPException(400, "Two-factor authentication is not enabled")
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(400, "Your password is incorrect")
    if not verify_totp(user.totp_secret or "", body.code):
        raise HTTPException(400, "That code is incorrect or has expired")
    user.totp_enabled = False
    user.totp_secret = None
    db.commit()
    return user
