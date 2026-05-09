import "./globals.css";

export const metadata = {
  title: "Marutitv",
  robots: {
    index: false,
    follow: false
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="text-black">
        {children}
      </body>
    </html>
  );
}