// Team load test wallets (2026-12-08): 13 wallets the team generated and funded to test many traders at once.
// Their trades are real devnet transactions, but they are not users: `/stats` reports them apart, labelled as
// test wallets, and never in `wallets` or `trades`. Public keys only; the secret keys stay off the repo.

export const TEST_WALLETS: readonly string[] = [
  "G5AjxeTsFoF6aFu36epzB4vDLBR2VrcKmkjttGDZMsoN",
  "9cVhJ2T8uA2jNHkoLx9cVJZrHKzhmF5bLxZ4iLsC4HNj",
  "2kkWDuFpc6kMiH9cfhNhR2DHe8AXHoNTJzCwJk3LEBa8",
  "ErVPG6dGyL8qF1jK9KFS5KQKWt9Bu7m5LHjepgR5VEa9",
  "8ocWuWEF9X5B8PQH22StXhq8RNzHviN5Tm7jrSAeLKCs",
  "HtvE49knoS5z6aHHEzMMw2ah5CBM7SeLtr28VqEG6Gv1",
  "AMuK9tXmTYgFGS9evesk9zdJG8VDTqbjUZpcVCwQANcx",
  "GiUcqR8aeyeypihAwQErA7WFRPMCm4Jn3VwpMYNqzzmu",
  "5bo1uUkC6kabH57TVkvDh11GtbpVdRdF7Zpr9ULBQqkj",
  "JAWhGfonXZYcDXuLNBDGpZR9zBqY4JfW26tTb1GFjD5F",
  "GzcGmmWAWueqKjVDAPo5a1EcjPPafq9GL78i6P3LqhfP",
  "5pdThByAPAy6jGKquzqvoJfyDt7cqFBnJNg3azRUvk9W",
  "HXhjKCXtjsBnrwFer4pL6sXcdueBesbdrBDudPZWjiwX",
];
