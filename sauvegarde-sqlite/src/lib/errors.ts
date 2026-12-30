/** Erreur prévue, dont le message peut être montré à l'utilisateur. */
export class HttpError extends Error {
  status: number
  code: string | undefined
  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}
