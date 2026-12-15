import { NotFoundError } from "../../common/errors.js";
import { findUserById } from "./user.repository.js";

export const getUserById = async (id: string) => {
  const user = await findUserById(id);
  if (!user) {
    throw new NotFoundError("Użytkownik nie znaleziony");
  }
  const { password, ...userWithoutPassword } = user;
  return userWithoutPassword;
};
