import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'A.M.B Cloud — منظومة محاسبية متكاملة',
  description: 'إدارة المشتريات، المبيعات، المخزون، العملاء، الموردون، الخزينة، والمحاسبة',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body className="bg-slate-100 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
