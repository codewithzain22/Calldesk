export const createClient = (...a: any[]) => (globalThis as any).__fake.createClient(...a)
