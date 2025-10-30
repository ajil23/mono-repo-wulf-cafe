export function getOrCreateDeviceId(): string {
  const DEVICE_ID_KEY = "wulfcafe_device_id";

  // Cek apakah sudah ada di memory (untuk session yang sama)
  if (typeof window === "undefined") return "";

  // Cek localStorage
  let deviceId = localStorage.getItem(DEVICE_ID_KEY);

  if (!deviceId) {
    deviceId = `device_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 11)}`;
    localStorage.setItem(DEVICE_ID_KEY, deviceId);
  }

  return deviceId;
}

export function clearDeviceId(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem("wulfcafe_device_id");
  }
}
