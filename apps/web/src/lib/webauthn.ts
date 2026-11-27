/**
 * Helpers WebAuthn (Passkey) sem dependências externas.
 *
 * Converte entre base64url <-> Uint8Array/ArrayBuffer e serializa os
 * resultados de navigator.credentials.create/get para o formato JSON
 * esperado pelo @simplewebauthn/server.
 */

function base64UrlToBuffer(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

function bufferToBase64Url(buffer: ArrayBuffer | Uint8Array | null): string {
  if (!buffer) {
    return ''
  }
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodePublicKeyCredentialCreationOptions(
  optionsJSON: Record<string, unknown>,
): PublicKeyCredentialCreationOptions {
  const challenge = base64UrlToBuffer(optionsJSON.challenge as string)
  const user = optionsJSON.user as Record<string, unknown>
  const userId = base64UrlToBuffer(user.id as string)

  const excludeCredentials =
    ((optionsJSON.excludeCredentials as Array<Record<string, unknown>>) ?? []).map((cred) => ({
      type: 'public-key' as const,
      id: base64UrlToBuffer(cred.id as string),
      transports: cred.transports as AuthenticatorTransport[] | undefined,
    }))

  return {
    ...optionsJSON,
    challenge: challenge as unknown as BufferSource,
    user: {
      ...user,
      id: userId as unknown as BufferSource,
    } as unknown as PublicKeyCredentialUserEntity,
    excludeCredentials: excludeCredentials.length > 0 ? excludeCredentials : undefined,
  } as unknown as PublicKeyCredentialCreationOptions
}

function decodePublicKeyCredentialRequestOptions(
  optionsJSON: Record<string, unknown>,
): PublicKeyCredentialRequestOptions {
  const challenge = base64UrlToBuffer(optionsJSON.challenge as string)

  const allowCredentials =
    ((optionsJSON.allowCredentials as Array<Record<string, unknown>>) ?? []).map((cred) => ({
      type: 'public-key' as const,
      id: base64UrlToBuffer(cred.id as string) as unknown as BufferSource,
      transports: cred.transports as AuthenticatorTransport[] | undefined,
    }))

  return {
    ...optionsJSON,
    challenge: challenge as unknown as BufferSource,
    allowCredentials: allowCredentials.length > 0 ? allowCredentials : undefined,
  } as unknown as PublicKeyCredentialRequestOptions
}

export async function startPasskeyRegistration(
  optionsJSON: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const options = decodePublicKeyCredentialCreationOptions(optionsJSON)
  const credential = (await navigator.credentials.create({ publicKey: options })) as
    | PublicKeyCredential
    | null

  if (!credential) {
    throw new Error('Nenhuma credencial foi criada.')
  }

  const response = credential.response as AuthenticatorAttestationResponse

  return {
    id: credential.id,
    rawId: bufferToBase64Url(credential.rawId),
    type: credential.type,
    clientExtensionResults: credential.getClientExtensionResults?.() ?? {},
    authenticatorAttachment: (credential as PublicKeyCredential & { authenticatorAttachment?: string })
      .authenticatorAttachment,
    response: {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      attestationObject: bufferToBase64Url(response.attestationObject),
      transports:
        typeof response.getTransports === 'function' ? response.getTransports() : ['internal'],
    },
  }
}

export async function startPasskeyAuthentication(
  optionsJSON: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const options = decodePublicKeyCredentialRequestOptions(optionsJSON)
  const credential = (await navigator.credentials.get({ publicKey: options })) as
    | PublicKeyCredential
    | null

  if (!credential) {
    throw new Error('Nenhuma credencial foi selecionada.')
  }

  const response = credential.response as AuthenticatorAssertionResponse

  return {
    id: credential.id,
    rawId: bufferToBase64Url(credential.rawId),
    type: credential.type,
    clientExtensionResults: credential.getClientExtensionResults?.() ?? {},
    authenticatorAttachment: (credential as PublicKeyCredential & { authenticatorAttachment?: string })
      .authenticatorAttachment,
    response: {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      authenticatorData: bufferToBase64Url(response.authenticatorData),
      signature: bufferToBase64Url(response.signature),
      userHandle: response.userHandle ? bufferToBase64Url(response.userHandle) : undefined,
    },
  }
}
