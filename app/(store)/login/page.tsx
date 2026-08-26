import { LoginForm } from "@/components/auth/login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;

  return (
    <section className="mx-auto flex w-full max-w-md flex-col px-6 py-16 md:px-16">
      <h1 className="font-display text-[32px] leading-[1.15] text-ink">Masuk</h1>
      <p className="mt-2 text-[15px] text-taupe-dark">
        Lanjutkan belanja dengan akun Anda.
      </p>
      <div className="mt-8 rounded-sm border border-taupe bg-paper-raised p-6 md:p-8">
        <LoginForm redirect={sp.redirect} />
      </div>
    </section>
  );
}