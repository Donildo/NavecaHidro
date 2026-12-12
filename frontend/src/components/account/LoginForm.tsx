"use client";

import { useActionState, useId, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { login, type LoginState } from "@/lib/auth-actions";

const field =
  "h-11 w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:outline-none aria-invalid:border-error";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(
    login,
    {},
  );
  const [show, setShow] = useState(false);
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <form action={action} className="flex flex-col gap-gutter-md" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-gutter-xs rounded bg-error-container p-gutter-sm font-body text-body-md text-on-error-container"
        >
          <Icon name="error" className="text-[20px]" />
          {state.error}
        </p>
      )}
      <label className="flex flex-col gap-1">
        <span className="font-label text-label-md text-on-surface">E-mail</span>
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={state.email}
          aria-invalid={!!state.error}
          aria-describedby={state.error ? errorId : undefined}
          className={field}
          // devolve o foco ao e-mail depois de um erro
          autoFocus
        />
      </label>
      <div className="flex flex-col gap-1">
        <label
          htmlFor={`${id}-pwd`}
          className="font-label text-label-md text-on-surface"
        >
          Senha
        </label>
        <div className="relative">
          <input
            id={`${id}-pwd`}
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
            aria-invalid={!!state.error}
            aria-describedby={state.error ? errorId : undefined}
            className={`${field} pr-12`}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-pressed={show}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-on-surface-variant hover:text-on-surface"
          >
            <Icon
              name={show ? "visibility_off" : "visibility"}
              className="text-[20px]"
              label={show ? "Esconder senha" : "Mostrar senha"}
            />
          </button>
        </div>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center justify-center gap-gutter-xs rounded bg-primary px-gutter-md font-label text-label-lg text-on-primary hover:opacity-90 disabled:opacity-60"
      >
        <Icon
          name={pending ? "progress_activity" : "login"}
          className={`text-[18px] ${pending ? "animate-spin" : ""}`}
        />
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
