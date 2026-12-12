"use client";

import { useApp } from "@/context/AppContext";
import Modal from "./Modal";
import LanguageCurrencyPanel from "./LanguageCurrencyPanel";

export default function LanguageCurrencyModal() {
  const { languageOpen, closeLanguage } = useApp();

  return (
    <Modal
      open={languageOpen}
      onClose={closeLanguage}
      title="Choose a language and region"
      size="lg"
      footer={
        <div className="flex justify-end">
          <button onClick={closeLanguage} className="btn-dark !rounded-lg">Save and close</button>
        </div>
      }
    >
      <p className="-mt-2 mb-7 text-sm text-ink-soft">
        Select the language you want to browse in and the currency used to display prices.
      </p>
      <LanguageCurrencyPanel />
    </Modal>
  );
}
