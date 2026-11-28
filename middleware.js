import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';

// Keeps the session fresh and sends signed-out visitors to login.
export async function middleware(request) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const isLogin = request.nextUrl.pathname === '/login';
  const url = request.nextUrl.clone();

  if (!user && !isLogin) {
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  if (user && isLogin) {
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|logo.png|logo-white.png).*)'] };
