import { startTransition, type FormEvent } from "react";

/**
 * React resets an uncontrolled form after its `action` settles. For edit forms that
 * puts selects back on their previous values (so the next save overwrites the data)
 * and discards what was typed when a save fails. Dispatching from onSubmit avoids it.
 */
export function useSubmitWithoutReset(action: (form: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => action(form));
  };
}
