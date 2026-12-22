import { StyleSheet, Text } from "react-native";
import { Card, Screen, ScreenHeader } from "../components/SpaceUI";
import { useThemedStyles, type Colors } from "../lib/theme";

// Lengkapi semua nilai dalam [kurung siku] sebelum dipublikasikan
const OWNER = "[Developer or company name]";
const EMAIL = "[privacy@your-domain.com]";
const UPDATED = "[Publication date]";

type Section = { title: string; body?: string; items?: string[] };

const SECTIONS: Section[] = [
  {
    title: "1. Who we are",
    body: `Poketto is a personal and shared money management app operated by ${OWNER} ("we", "us"). This policy explains what data we collect, why, and the choices you have.`,
  },
  {
    title: "2. Information we collect",
    items: [
      "Account: name, email address, username, password, and optionally gender and avatar. If you sign in with Google, we receive a Google sign-in token used to identify your account.",
      "Financial records you enter: wallets, balances, transactions, categories, notes, budgets, bills, debts, goals and wishlist items.",
      "Shared spaces: membership, roles, invitations and bill splits.",
      "Receipts: photos or images you choose to scan, and the details read from them.",
      "Notifications: push token, platform and device name.",
      "Security: app PIN settings. Biometric checks are performed by your device; we do not receive your fingerprint or face data.",
    ],
  },
  {
    title: "3. How we use it",
    items: [
      "To create and secure your account.",
      "To record, calculate and display your finances.",
      "To run shared spaces and send notifications and reminders.",
      "To read receipts and generate spending insights.",
    ],
  },
  {
    title: "4. Sharing",
    body: "Members of a shared space can see the information recorded in that space. Transactions you mark as private are hidden from other members. We also use these service providers:",
    items: [
      "Google, for sign-in and Android push delivery (Firebase Cloud Messaging).",
      "Expo, and Apple or Google, to deliver push notifications.",
      "[AI provider name], which processes [receipt images and financial data] for scanning and insights.",
      "[Hosting and database provider], located in [country].",
    ],
  },
  {
    title: "5. Selling and advertising",
    body: "We do not sell your personal data or use it for advertising. We may disclose data when the law requires it.",
  },
  {
    title: "6. Storage and security",
    body: "Data is sent over [HTTPS/TLS] and stored on our servers. Passwords are stored [hashed]. No system is completely secure, but we work to protect your information.",
  },
  {
    title: "7. Retention and deletion",
    body: `You can delete your account in the app under Account > Delete account, or by emailing ${EMAIL}. We delete your data within [number] days, except where we must keep it by law. [Explain what happens to records in shared spaces.] Receipt images are [deleted after processing / kept for a stated period].`,
  },
  {
    title: "8. Your rights",
    body: "Depending on where you live, including under Indonesia's Personal Data Protection Law, you may ask to access, correct, delete or get a copy of your data, or withdraw consent. You can turn off camera, photo and notification permissions in your device settings.",
  },
  {
    title: "9. Children",
    body: "Poketto is not intended for children under [age]. We do not knowingly collect their data.",
  },
  {
    title: "10. Changes and contact",
    body: `We may update this policy and will change the date above when we do. Questions or requests: ${EMAIL}.`,
  },
];

export default function PrivacyScreen() {
  const styles = useThemedStyles(makeStyles);
  return (
    <Screen>
      <ScreenHeader
        title="Privacy Policy"
        subtitle={`Last updated: ${UPDATED}`}
      />
      {SECTIONS.map((section) => (
        <Card key={section.title}>
          <Text style={styles.title} accessibilityRole="header">
            {section.title}
          </Text>
          {section.body ? (
            <Text style={styles.body}>{section.body}</Text>
          ) : null}
          {section.items?.map((item) => (
            <Text key={item} style={styles.body}>
              {"•  "}
              {item}
            </Text>
          ))}
        </Card>
      ))}
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    title: { fontSize: 14, fontWeight: "600", color: c.ink },
    body: { fontSize: 13, lineHeight: 20, color: c.muted },
  });
