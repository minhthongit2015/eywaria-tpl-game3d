/**
 * The tenant an account signs in under: the development tenant the local Eywaria server is provisioned
 * with. A deployment that serves several tenants chooses it from its own configuration instead.
 */
export const LOCAL_TENANT = Object.freeze({ id: 'default', securityDomainId: 'default' } as const);
