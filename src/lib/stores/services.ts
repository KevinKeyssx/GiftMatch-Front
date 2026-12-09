import { createServiceContainer, type AppServiceContainer } from '../../infrastructure/di/ServiceContainer.ts';

let containerInstance: AppServiceContainer | null = null;

/**
 * Lazy singleton wrapper around the Clean Architecture composition root.
 */
export function getServices(): AppServiceContainer {
  if (!containerInstance) {
    containerInstance = createServiceContainer();
  }
  return containerInstance;
}
