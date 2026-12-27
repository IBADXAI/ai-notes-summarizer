// A development build can expose deferred experiments without changing stored data.
export const showExperiments = import.meta.env.VITE_NUKTA_EXPERIMENTAL === '1'
