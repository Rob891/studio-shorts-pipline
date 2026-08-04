export class ProjectError extends Error { constructor(message: string, public code: "INVALID" | "NOT_FOUND" | "ACTIVE_RENDER" | "STORAGE" | "BACKUP" | "UNSUPPORTED") { super(message); } }
