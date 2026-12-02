import { sha256 } from "js-sha256";

const isCustomerToken = (customer: string) => /^[a-f0-9]{64}$/i.test(customer);

/**
 * The customer's token, from a token or a customer ID. Lower case: the
 * composition's URL is, and a hash is too
 */
export const toCustomerToken = (customer: string) =>
  isCustomerToken(customer) ? customer.toLowerCase() : sha256(customer);
