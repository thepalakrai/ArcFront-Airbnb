import ComingSoon from "@/components/ComingSoon";

export const metadata = {
  title: "Identity verification · Stayly",
  description: "Learn about identity verification on Stayly.",
};

export default function IdentityVerificationPage() {
  return (
    <ComingSoon
      title="Identity verification"
      blurb="Government-ID verification (KYC) is not available in this demo. Email verification and two-factor authentication are already supported in Account settings; full ID checks would require a paid verification provider."
    />
  );
}
