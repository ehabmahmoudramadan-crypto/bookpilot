'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function Home() {
  const router = useRouter();
  useEffect(() => { router.replace('/calendar/'); }, [router]);
  return (
    <div className="grid min-h-screen place-items-center bg-canvas">
      <div className="h-2 w-48 rounded-full skeleton" />
    </div>
  );
}
