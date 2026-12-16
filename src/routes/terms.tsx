import { createFileRoute, Link } from '@tanstack/react-router';
import { pageHead } from '@/components/truck-ui';

export const Route = createFileRoute('/terms')({
  head: () => pageHead('Terms of use', 'Terms for using Madison Food Trucks and optional Google Maps information.'),
  component: Terms,
});
function Terms() {
  return <main className="mx-auto max-w-2xl space-y-5 px-5 py-10"><h1 className="text-3xl font-bold">Terms of use</h1>
    <p>Madison Food Trucks displays published truck information. Schedules may change; confirm with the operator before traveling. Fictional test schedules are not real stops.</p>
    <p>Optional Google listing information is provided by Google Maps. Your use of that information is subject to the <a className="underline" href="https://maps.google.com/help/terms_maps/">Google Maps/Google Earth Additional Terms of Service</a>, incorporated here by reference. Google listing hours do not establish a truck’s location or schedule for a particular day.</p>
    <Link to="/privacy" className="block underline">Privacy policy</Link><Link to="/today" className="block underline">Back to trucks</Link>
  </main>;
}