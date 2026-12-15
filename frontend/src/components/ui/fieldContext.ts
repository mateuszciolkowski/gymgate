import { createContext, useContext } from "react";

/** Ids a FormField hands to the control inside it (#204): label target, hint and error text. */
export interface FieldIds {
  id: string;
  hintId: string;
  errorId: string;
  hasHint: boolean;
  hasError: boolean;
}

export const FieldContext = createContext<FieldIds | null>(null);

export const useFieldIds = () => useContext(FieldContext);
