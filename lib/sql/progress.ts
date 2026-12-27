// Keep SQL out of the original five-module course and daily review namespace.
export const cursor = 'datasteps:sql:current'
export const lessonKey = (id: string) => 'sql:' + id
