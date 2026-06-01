const PERSONAL_EMAIL_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "yahoo.in",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "protonmail.com",
  "pm.me",
  "zoho.com",
  "mail.com",
  "gmx.com",
  "rediffmail.com",
];

const isValidEmailFormat = (email = "") => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim().toLowerCase());
};

const getDomainFromEmail = (email = "") => {
  const normalized = String(email).trim().toLowerCase();
  const parts = normalized.split("@");
  return parts.length === 2 ? parts[1] : "";
};

const isPersonalEmailDomain = (email = "") => {
  const domain = getDomainFromEmail(email);
  return PERSONAL_EMAIL_DOMAINS.includes(domain);
};

const validateRecruiterEmail = (
  email = "",
  accountType = "company/business"
) => {
  const normalizedEmail = String(email).trim().toLowerCase();
  const normalizedAccountType = String(accountType).trim().toLowerCase();

  if (!normalizedEmail) {
    return "Email is required";
  }

  if (!isValidEmailFormat(normalizedEmail)) {
    return "Enter a valid email address";
  }

  if (normalizedAccountType === "company/business") {
    if (isPersonalEmailDomain(normalizedEmail)) {
      return "Company / Business account must use an official company email";
    }
  }

  return "";
};

module.exports = {
  validateRecruiterEmail,
  isPersonalEmailDomain,
  getDomainFromEmail,
};