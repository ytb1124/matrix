"use client";

import Link from "next/link";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { useSiteAuth } from "@/components/site-auth-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const ToolkitLoginContext = createContext<((next: string, trigger: HTMLButtonElement) => void) | null>(null);

export function ToolkitAccess({ children }: { children: ReactNode }) {
  const { href } = useLanguage();
  const [next, setNext] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const loginPath = `/login?${new URLSearchParams({ next: href(next ?? "/toolkit") })}`;

  return <ToolkitLoginContext.Provider value={(path, button) => {
    trigger.current = button;
    setNext(path);
  }}>
    {children}
    <Dialog open={next !== null} onOpenChange={(open) => { if (!open) setNext(null); }}>
      <DialogContent className="p-7 sm:max-w-[430px]" showCloseButton={false}
        onCloseAutoFocus={(event) => { event.preventDefault(); trigger.current?.focus(); }}>
        <DialogClose className="absolute top-3 right-3 grid size-9 cursor-pointer place-items-center rounded-md hover:bg-muted"
          aria-label="로그인 안내 닫기"><X size={18} aria-hidden="true" /></DialogClose>
        <DialogTitle className="pr-7 leading-snug">로그인이 필요합니다</DialogTitle>
        <DialogDescription className="leading-relaxed break-keep">MATRIX 계정으로 로그인하면 이 도구를 사용할 수 있습니다.</DialogDescription>
        <Button asChild size="lg"><Link href={loginPath}>로그인하기</Link></Button>
      </DialogContent>
    </Dialog>
  </ToolkitLoginContext.Provider>;
}

export function ToolkitAction({ href, returnTo = href, label, newTab = false, className, children }: {
  href: string;
  returnTo?: string;
  label: string;
  newTab?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const requestLogin = useContext(ToolkitLoginContext);
  const { user, loading } = useSiteAuth();
  const { t } = useLanguage();
  if (!requestLogin) throw new Error("ToolkitAccess is required");

  if (user) {
    if (!newTab) return <Link href={href} className={className} aria-label={label}>{children}</Link>;
    return <a href={href} className={className} target="_blank" rel="noopener noreferrer"
      aria-label={`${t(label)} ${t("(새 탭)")}`}>{children}</a>;
  }

  return <button type="button" className={className} aria-label={label} aria-haspopup="dialog" disabled={loading}
    onClick={(event) => requestLogin(returnTo, event.currentTarget)}>{children}</button>;
}
