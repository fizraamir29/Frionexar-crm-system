import './globals.css';
import { BRAND } from '@/lib/brand';
export const metadata = { title: BRAND.name, description: 'Agency workspace for projects, clients, and finances.' };
export const viewport = { width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }) {
  return (<html lang="en"><body>{children}</body></html>);
}
