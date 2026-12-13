export function calculateTrainingProgress(modules = []) {
  if (!Array.isArray(modules) || modules.length === 0) {
    return { completedCount: 0, total: 0, percentage: 0 };
  }
  const completedCount = modules.filter((module) => module.completed).length;
  return {
    completedCount,
    total: modules.length,
    percentage: Math.round((completedCount / modules.length) * 100),
  };
}
