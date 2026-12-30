// Raffles -- public /raffles page. Flag-gated at the route level
// (flags.rafflesPage); when off the route redirects home, so this component
// only mounts when the page is live.
import RaffleRedesignA from '@/components/raffles/RaffleRedesignA';

const Raffles = () => <RaffleRedesignA />;

export default Raffles;
