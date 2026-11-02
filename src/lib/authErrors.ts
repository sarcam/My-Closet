/** Traduce los errores más comunes de Supabase Auth. */
export function friendlyError(message: string): string {
  if (/after \d+ seconds|rate limit/i.test(message))
    return 'Espera un minuto antes de intentarlo de nuevo. Si ya creaste la cuenta, toca «Ya tengo cuenta» y entra.';
  if (/invalid login credentials/i.test(message)) return 'Correo o contraseña incorrectos.';
  if (/email not confirmed/i.test(message)) return 'Confirma tu correo con el enlace que te enviamos y vuelve a intentarlo.';
  if (/already registered|already exists/i.test(message)) return 'Ese correo ya tiene cuenta. Toca «Ya tengo cuenta» y entra.';
  if (/password should be at least/i.test(message)) return 'La contraseña debe tener al menos 6 caracteres.';
  if (/same.*password|different from the old/i.test(message)) return 'La nueva contraseña debe ser distinta a la anterior.';
  return message;
}
