"use client";

import Link from "next/link";

type Common = {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
};

export function PrimaryButton({
  children,
  className = "",
  disabled,
  onClick,
  type = "button",
}: Common & { onClick?: () => void; type?: "button" | "submit" }) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition duration-200 hover:scale-[1.01] hover:bg-teal-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className = "",
  disabled,
  onClick,
  type = "button",
}: Common & { onClick?: () => void; type?: "button" | "submit" }) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-[var(--card)] px-5 py-2.5 text-sm font-medium transition duration-200 hover:border-teal-400 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 sm:w-auto ${className}`}
    >
      {children}
    </button>
  );
}

export function PrimaryLink({
  href,
  children,
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition duration-200 hover:scale-[1.01] hover:bg-teal-700 hover:shadow-md sm:w-auto ${className}`}
    >
      {children}
    </Link>
  );
}

export function SecondaryLink({
  href,
  children,
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-[var(--card)] px-5 py-2.5 text-sm font-medium transition duration-200 hover:border-teal-400 hover:shadow-sm dark:border-slate-600 dark:text-slate-200 sm:w-auto ${className}`}
    >
      {children}
    </Link>
  );
}
