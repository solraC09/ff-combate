// Condições do livro base (capítulo de combate), com resumo em português.
export interface ConditionInfo { name: string; kind: "neg" | "pos"; text: string; noDuration?: boolean }

export const CONDITIONS: ConditionInfo[] = [
  { name: "Battered", kind: "neg", text: "Não pode recuperar HP." },
  { name: "Berserk", kind: "neg", text: "Só pode fazer 1 Weapon Attack por Rodada; acertos ganham Damage Spiking 1." },
  { name: "Blind", kind: "neg", text: "1 Bane em Weapon e Spell Attacks e não tira Sucesso Crítico." },
  { name: "Bleeding", kind: "neg", text: "1d4 de dano por Rodada, +1 cumulativo a cada Rodada." },
  { name: "Charm", kind: "neg", text: "Quem te deu Charm pode usar sua Ação." },
  { name: "Confuse", kind: "neg", text: "Role 1d6 no início do Turno: 1–2 ajuda o inimigo · 3–4 nada útil · 5–6 normal. Dano acaba com o Confuse." },
  { name: "Entangled", kind: "neg", text: "Não troca de Row nem faz Weapon Attack." },
  { name: "Knockdown", kind: "neg", text: "Caído: gaste a Ação para levantar antes de agir ou reagir." },
  { name: "Paralyzed", kind: "neg", text: "Sem Ações e sem Reações." },
  { name: "Petrify", kind: "neg", text: "Sem Ações e Reações; PD e MD contam como 0." },
  { name: "Poison", kind: "neg", text: "Fim do Turno: 1d4 de dano (1d6 se agiu)." },
  { name: "Prone", kind: "neg", text: "Deitado: Melee contra você tem Boon, Ranged tem Bane." },
  { name: "Seal", kind: "neg", text: "Não pode usar Ações que gastam MP." },
  { name: "Silence", kind: "neg", text: "Não pode falar nem usar Ações com MCM (inclui magias)." },
  { name: "Sleep", kind: "neg", text: "Sem Ações e Reações; um ataque que acerte acorda." },
  { name: "Slow", kind: "neg", text: "Suas Ações sempre resolvem por último." },
  { name: "Stop", kind: "neg", text: "Sem Ações e Reações; ao acabar, rerrola Iniciativa." },
  { name: "Stun", kind: "neg", text: "Sem Ações, mas pode fazer Reações." },
  { name: "Zombie", kind: "neg", text: "Tudo que curaria seu HP vira dano." },
  { name: "Auto-Life", kind: "pos", text: "Ao chegar a 0 HP, revive com 20% do HP máximo.", noDuration: true },
  { name: "Float", kind: "pos", text: "Flutuando: imune a efeitos de chão, sem Knockdown/Prone." },
  { name: "Haste", kind: "pos", text: "Suas Ações sempre resolvem primeiro." },
  { name: "Invisible", kind: "pos", text: "Não pode ser alvo único de quem depende da visão; agir acaba." },
  { name: "Protect", kind: "pos", text: "Damage Reduction X (Physical)." },
  { name: "Reflect", kind: "pos", text: "Magias que te miram vão para um oponente aleatório." },
  { name: "Regen", kind: "pos", text: "Fim do Turno: recupera HP = seu maior Combat Modifier." },
  { name: "Shell", kind: "pos", text: "Damage Reduction X (Magical)." },
];

const BY_NAME = new Map(CONDITIONS.map((c) => [c.name.toLowerCase(), c]));
export const conditionInfo = (name: string) => BY_NAME.get(name.toLowerCase());
