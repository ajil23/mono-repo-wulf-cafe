/**
 * Helper function untuk bind controller method agar context 'this' tetap terjaga
 * @param controller - Instance controller
 * @param method - Nama method yang akan di-bind
 * @returns Bound method yang bisa langsung digunakan di route
 */
export function bindController<T>(
  controller: T,
  method: keyof T
): T[keyof T] extends (...args: any[]) => any ? T[keyof T] : never {
  if (typeof controller[method] !== "function") {
    throw new Error(`Method ${String(method)} is not a function on controller`);
  }

  return (controller[method] as any).bind(controller);
}

/**
 * Helper function untuk bind multiple methods sekaligus
 * @param controller - Instance controller
 * @param methods - Array nama method yang akan di-bind
 * @returns Object berisi bound methods
 */
export function bindControllerMethods<T, K extends keyof T>(
  controller: T,
  methods: K[]
): { [P in K]: T[P] } {
  const boundMethods = {} as { [P in K]: T[P] };

  methods.forEach((method) => {
    if (typeof controller[method] !== "function") {
      throw new Error(
        `Method ${String(method)} is not a function on controller`
      );
    }
    boundMethods[method] = (controller[method] as any).bind(controller);
  });

  return boundMethods;
}

/**
 * Helper function untuk auto-bind semua methods dari controller
 * @param controller - Instance controller
 * @returns Controller dengan semua method sudah di-bind
 */
export function autoBindController<T extends Record<string, any>>(
  controller: T
): T {
  const boundController = {} as T;

  Object.getOwnPropertyNames(Object.getPrototypeOf(controller))
    .filter((name) => {
      return name !== "constructor" && typeof controller[name] === "function";
    })
    .forEach((methodName) => {
      boundController[methodName as keyof T] =
        controller[methodName].bind(controller);
    });

  // Copy non-function properties
  Object.keys(controller).forEach((key) => {
    if (typeof controller[key] !== "function") {
      boundController[key as keyof T] = controller[key];
    }
  });

  return boundController;
}
