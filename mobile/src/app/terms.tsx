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
    title: "1. Agreement",
    body: `These terms are between you and ${OWNER}, the operator of Poketto. By creating an account or using the app, you agree to them and to our Privacy Policy.`,
  },
  {
    title: "2. The service",
    body: "Poketto helps you record and review personal and shared finances. It is not a bank, payment service or financial adviser, and it does not hold or move your money.",
  },
  {
    title: "3. Your account",
    body: "You must be at least [age]. Keep your password and PIN private, give accurate information, and tell us if you think someone else has accessed your account.",
  },
  {
    title: "4. Shared spaces",
    body: "Information recorded in a shared space can be seen by its members, except transactions marked private. Only invite people you trust. Bill splits and debts are records only; settling them is between members.",
  },
  {
    title: "5. Scanning and AI insights",
    body: "Receipt scanning and AI insights can be wrong or incomplete. Check the results before saving or acting on them. Insights are general information, not financial advice.",
  },
  {
    title: "6. Acceptable use",
    body: "You agree not to:",
    items: [
      "Break the law or infringe other people's rights.",
      "Access accounts or data that are not yours.",
      "Disrupt, attack or misuse the service.",
      "Upload harmful or unlawful content.",
    ],
  },
  {
    title: "7. Your content",
    body: "Your records remain yours. You allow us to store and process them only as needed to provide the service.",
  },
  {
    title: "8. Availability and liability",
    body: "We work to keep Poketto reliable but cannot promise it will always be available or error-free. Keep your own copies of important records. To the extent the law allows, we are not liable for indirect losses or for decisions based on the app. Nothing in these terms removes rights or liability that cannot be excluded by law, including consumer protection law.",
  },
  {
    title: "9. Ending use",
    body: "You may stop using Poketto or delete your account at any time. We may suspend accounts that seriously or repeatedly break these terms, and will explain why where the law allows.",
  },
  {
    title: "10. Changes, law and contact",
    body: `We will give notice of important changes before they apply. These terms are governed by the laws of [Indonesia / your country]. Questions: ${EMAIL}.`,
  },
];

export default function TermsScreen() {
  const styles = useThemedStyles(makeStyles);
  return (
    <Screen>
      <ScreenHeader
        title="Terms of Service"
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
