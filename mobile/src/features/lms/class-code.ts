// The 6 digits of a class code, as typed and as shown (spec 031, Task 9). Pure.

export const CODE_LENGTH = 6;
/** What was typed or pasted, such as "482 913", as up to 6 digits. */
export const cleanCode = (text: string): string => text.replace(/\D/g, '').slice(0, CODE_LENGTH);
export const codeReady = (code: string): boolean => /^\d{6}$/.test(code);
/** "482 913" */
export const codeText = (code: string): string => `${code.slice(0, 3)} ${code.slice(3)}`;
