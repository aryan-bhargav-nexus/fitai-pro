// Name pools for the Developer Demo Gym Generator. Deliberately larger and
// more varied than the hand-authored demo fixtures (lib/demo/
// intelligenceScenarios.ts, lib/demo/advisorDemoScenarios.ts) which only
// ever needed 30-40 named personas — a 500-member population must not
// visibly repeat the same handful of names, so this pool is combinatorial
// (first x last) rather than a fixed list of full names.

export const FEMALE_FIRST_NAMES = [
  'Aditi', 'Priya', 'Sofia', 'Elena', 'Naomi', 'Grace', 'Aisha', 'Ingrid', 'Chloe', 'Yuki',
  'Isabella', 'Meera', 'Fatima', 'Layla', 'Zara', 'Maya', 'Priyanka', 'Ava', 'Emma', 'Olivia',
  'Sophia', 'Mia', 'Amelia', 'Harper', 'Evelyn', 'Nora', 'Riya', 'Ananya', 'Kavya', 'Diya',
  'Neha', 'Pooja', 'Simran', 'Anjali', 'Divya', 'Ritika', 'Tanya', 'Ishita', 'Lily', 'Zoe',
  'Hannah', 'Ella', 'Freya', 'Ruby', 'Amara', 'Nadia', 'Leila', 'Samira', 'Yasmin', 'Farah',
  'Camila', 'Valentina', 'Gabriela', 'Renata', 'Luiza', 'Beatriz', 'Ines', 'Marta', 'Carmen', 'Rosa',
] as const

export const MALE_FIRST_NAMES = [
  'Marcus', 'Daniel', 'Kabir', 'Ryan', 'Rahul', 'Omar', 'Samuel', 'Noah', 'Connor', 'Henry',
  'Ben', 'Theo', 'Victor', 'Tomas', 'Lucas', 'Arjun', 'Rohan', 'Vikram', 'Aditya', 'Karan',
  'Ethan', 'Liam', 'Mason', 'Jack', 'Oliver', 'James', 'William', 'Benjamin', 'Elias', 'Alexander',
  'Ravi', 'Sanjay', 'Amit', 'Vivek', 'Nikhil', 'Rajesh', 'Suresh', 'Anand', 'Deepak', 'Manish',
  'Diego', 'Mateo', 'Santiago', 'Andres', 'Rafael', 'Bruno', 'Felipe', 'Gabriel', 'Joaquin', 'Pedro',
  'Kwame', 'Kofi', 'Femi', 'Chidi', 'Tunde', 'Sipho', 'Thabo', 'Jabari', 'Zane', 'Malik',
] as const

export const LAST_NAMES = [
  'Sharma', 'Webb', 'Nair', 'Osei', 'Martins', 'Malhotra', 'Petrova', 'Fitzgerald', 'Chen', 'Alonso',
  'Okafor', 'Novak', 'Rahman', 'Ferreira', 'Larsen', 'Verma', 'Bennett', 'Haddad', 'Tanaka', 'Kim',
  'Rossi', 'Thompson', 'Iyer', 'Walsh', 'Zahra', 'Duval', 'Haidari', 'Carter', 'Ahmed', 'Nilsson',
  'Patel', 'Gupta', 'Singh', 'Reddy', 'Kumar', 'Rao', 'Menon', 'Pillai', 'Joshi', 'Desai',
  'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Wilson',
  'Anderson', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Perez', 'White', 'Harris', 'Clark',
  'Silva', 'Santos', 'Costa', 'Pereira', 'Almeida', 'Cardoso', 'Barros', 'Rocha', 'Dias', 'Teixeira',
  'Okonkwo', 'Adeyemi', 'Mensah', 'Diallo', 'Traore', 'Nkosi', 'Dlamini', 'Moyo', 'Banda', 'Mwangi',
] as const

export type Gender = 'male' | 'female'

export function fullName(rng: () => number, gender: Gender, pick: <T>(rng: () => number, items: readonly T[]) => T): string {
  const first = pick(rng, gender === 'female' ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES)
  const last = pick(rng, LAST_NAMES)
  return `${first} ${last}`
}

/** Lowercase, ascii-only slug for the email local-part — collision risk
 *  handled by the caller appending the population index, not by this
 *  function (a slug alone is not guaranteed unique across 500 members
 *  sharing common name combinations). */
export function slugify(name: string): string {
  // Every name in the pools above is plain ASCII, so no diacritic-stripping
  // step is needed — this only normalizes casing/spacing/punctuation.
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}
