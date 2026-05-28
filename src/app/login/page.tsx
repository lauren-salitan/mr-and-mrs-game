import LoginForm from "./LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <main className="flex-1 flex flex-col items-center justify-center px-6 py-6 gap-6">
      <header className="text-center">
        <h1 className="text-5xl sm:text-6xl font-black tracking-tight mb-2 bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-600 bg-clip-text text-transparent drop-shadow-sm">
          Mr. &amp; Mrs.
        </h1>
        <p className="text-sm sm:text-base opacity-70 max-w-md">
          This game is password-protected.
        </p>
      </header>
      <LoginForm next={next ?? "/"} />
    </main>
  );
}
