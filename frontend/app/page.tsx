import App from '@/components/App';

// The whole app is one client-side page (hash routes), exported as static files for Express to serve
export default function Page() {
  return <App />;
}
