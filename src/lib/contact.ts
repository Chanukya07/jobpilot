import type { Contact } from "./types";

/** Pull contact details out of resume text with simple patterns. The user can fix them on Profile. */
export function extractContact(text: string): Partial<Contact> {
  const head = text.slice(0, 1500);
  const email = head.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? "";
  const phone = head.match(/(\+?\d[\d\s().-]{8,16}\d)/)?.[0]?.replace(/\s+/g, " ").trim() ?? "";
  const link = (re: RegExp) => {
    const m = head.match(re)?.[0];
    return m ? (m.startsWith("http") ? m : `https://${m}`) : "";
  };
  const linkedin = link(/(https?:\/\/)?(www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+\/?/i);
  const github = link(/(https?:\/\/)?(www\.)?github\.com\/[A-Za-z0-9_-]+\/?/i);
  const firstLine = text
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l && !l.includes("@") && l.length < 60 && /^[A-Za-z .'-]+$/.test(l));
  return { name: firstLine ?? "", email, phone, linkedin, github };
}
