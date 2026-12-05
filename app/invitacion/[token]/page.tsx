import { getSessionUser } from "@/lib/auth";
import { getInvitation } from "@/lib/data";
import { AuthShell } from "@/components/auth/AuthShell";
import { EventCard } from "@/components/EventCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { InviteForm } from "./InviteForm";

export const metadata = { title: "Invitación" };

export default async function InvitacionPage({ params }: PageProps<"/invitacion/[token]">) {
  const { token } = await params;
  const [inv, session] = await Promise.all([getInvitation(token), getSessionUser()]);

  if (!inv) {
    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12">
        <EmptyState
          title="Esta invitación ya no sirve"
          action={
            <Button href={session ? "/" : "/entrar"} size="lg">
              {session ? "Ir a mis cuentas" : "Entrar a Cuentas"}
            </Button>
          }
        >
          Puede que el enlace esté incompleto o que te hayan quitado del evento. Pídele a quien te invitó que te lo mande de nuevo.
        </EmptyState>
      </main>
    );
  }

  const firstInviter = inv.inviterName.split(/\s+/)[0];
  return (
    <AuthShell
      art={
        <div className="mx-auto w-full max-w-[420px] rotate-[-1.5deg] px-1">
          <EventCard event={{ name: inv.eventName, kind: inv.kind, cardStyle: inv.cardStyle }} hideMoney />
        </div>
      }
      title={
        <>
          {firstInviter} te invitó a <span className="italic">{inv.eventName}</span>
        </>
      }
      subtitle={
        inv.accountExists
          ? `Entra con tu contraseña de Cuentas para ver los gastos y lo que te toca.`
          : `Crea una contraseña y listo: vas a ver todos los gastos y lo que te toca.`
      }
    >
      <InviteForm
        token={token}
        email={inv.email}
        memberName={inv.memberName}
        accountExists={inv.accountExists}
        sessionEmail={session?.email ?? null}
      />
    </AuthShell>
  );
}
