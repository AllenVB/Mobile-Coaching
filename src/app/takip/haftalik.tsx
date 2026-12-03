import { Redirect } from 'expo-router'

/** Kept so older links still work: this part now lives on the Ölçüm tab. */
export default function Moved() {
  return <Redirect href="/uye/takip?sekme=haftalik" />
}
