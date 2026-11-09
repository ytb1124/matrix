'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { SiteAccountMenu } from '@/components/site-account-menu';
import { useLanguage } from '@/components/language-provider';

export function MobileSiteMenu() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger className="site-mobile-menu-trigger" aria-label={t("전체 메뉴 열기")}><Menu aria-hidden="true" /></DialogTrigger>
    <DialogContent className="site-mobile-menu-panel top-3 left-3 translate-x-0 translate-y-0 max-w-none sm:max-w-none" showCloseButton={false}>
      <header><DialogTitle>MATRIX</DialogTitle><DialogClose aria-label={t("메뉴 닫기")}><X aria-hidden="true" /></DialogClose></header>
      <DialogDescription className="sr-only">공연장 찾기, 엔지니어 찾기, Audio Toolkit, 추천 사이트, 마이페이지와 관리자 설정으로 이동합니다.</DialogDescription>
      <nav aria-label="모바일 메뉴">
        <Link href="/venues" onClick={() => setOpen(false)}>공연장 찾기 <ArrowRight aria-hidden="true" /></Link>
        <Link href="/engineers" onClick={() => setOpen(false)}>엔지니어 찾기 <ArrowRight aria-hidden="true" /></Link>
        <Link href="/toolkit" onClick={() => setOpen(false)}>Audio Toolkit <ArrowRight aria-hidden="true" /></Link>
        <Link href="/resources" onClick={() => setOpen(false)}>추천 사이트 <ArrowRight aria-hidden="true" /></Link>
        <SiteAccountMenu variant="mobile" onNavigate={() => setOpen(false)} />
      </nav>
    </DialogContent>
  </Dialog>;
}
