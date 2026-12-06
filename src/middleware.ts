import { defineMiddleware } from "astro:middleware";
import { supabase } from "./lib/supabase";
import { getAuth, onAuthStateChanged } from "firebase/auth";
export const onRequest = defineMiddleware(async (ctx, next) => {

    const { url, cookies, redirect } = ctx;

    const isProtected = url.pathname.startsWith('/admin') && !url.pathname.startsWith('/admin/login');
    const isAdminApi = url.pathname.startsWith('/api/admin');

    if (!isProtected && !isAdminApi) return next();

    const unauthorizedResponse = () => {
        if (isAdminApi) {
            return new Response(JSON.stringify({ error: 'No autorizado' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' },
            });
        }
        return redirect('/admin/login');
    };

    const accessToken = cookies.get('sb-access-token')?.value;
    const refreshToken = cookies.get('sb-refresh-token')?.value;

    if (!accessToken || !refreshToken) {
        return unauthorizedResponse();
    }

    // Inyectamos la sesión manualmente
    const { data, error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
    });

    if (error || !data.user) {
        return unauthorizedResponse();
    }

    (ctx.locals as any).user = data.user;

    // Usuario válido ✔
    return next();

});