import { db } from "../../config/txContext.js";

const MAX_DEVICES = 10;

/** One row per device: whoever turned notifications on there last gets them. */
export const saveDevice = async (userId: string, address: string): Promise<void> => {
  await db().pushDevice.upsert({ where: { address }, create: { userId, address }, update: { userId, createdAt: new Date() } });
  const old = await db().pushDevice.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, skip: MAX_DEVICES, select: { id: true } });
  if (old.length > 0) await db().pushDevice.deleteMany({ where: { id: { in: old.map((d) => d.id) } } });
};

export const removeDevice = (userId: string, address: string) => db().pushDevice.deleteMany({ where: { userId, address } });
export const forgetAddress = (address: string) => db().pushDevice.deleteMany({ where: { address } });
export const webAddresses = async (userId: string): Promise<string[]> =>
  (await db().pushDevice.findMany({ where: { userId, kind: "WEB" }, select: { address: true } })).map((d) => d.address);
