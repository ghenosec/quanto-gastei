import { Page } from "@/components/page";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <Page title="Esta tela não existe">
      <ButtonLink href="/" variant="primary" size="large" full>
        Ir para o início
      </ButtonLink>
    </Page>
  );
}
