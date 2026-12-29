import { Message } from '../components/ui';
import { Header } from '../router';

export function NotFoundScreen() {
  return (
    <>
      <Header title="Not found" />
      <main>
        <Message text="There's nothing at this address." />
      </main>
    </>
  );
}
