import { createFileRoute, Link } from '@tanstack/react-router';
import { pageHead } from '@/components/truck-ui';

export const Route = createFileRoute('/privacy')({
  head: () => pageHead('Privacy policy', 'How Madison Food Trucks handles location and optional Google hours checks.'),
  component: Privacy,
});
function Privacy() {
  return <main className="mx-auto max-w-2xl space-y-5 px-5 py-10"><h1 className="text-3xl font-bold">Privacy policy</h1>
    <p>Truck records store public source information and Google place identifiers. Google hours and addresses returned by a live check are displayed temporarily and are not saved to truck records.</p>
    <p>Clicking Check live hours sends the truck’s place identifier to Google through this app. Google receives the service request and processes it under the <a className="underline" href="https://policies.google.com/privacy">Google Privacy Policy</a>, incorporated here by reference. A secure, one-hour session cookie verifies live-hours requests; no account is required.</p>
    <p>If you choose Near me, your browser asks permission for your location. It is used in your browser to calculate distances, not sent with Google hours checks. Site hosting may record visits, clicks, and technical errors.</p>
    <Link to="/terms" className="block underline">Terms of use</Link><Link to="/today" className="block underline">Back to trucks</Link>
  </main>;
}