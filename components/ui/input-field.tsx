import type { ComponentProps } from "react";

export function InputField({ label, id, ...props }: ComponentProps<"input"> & { label: string; id: string }) {
  return <div className="account-field"><label htmlFor={id}>{label}</label><input id={id} {...props} /></div>;
}
