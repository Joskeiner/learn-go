import { describe, expect, it } from "bun:test";
import {
  createLocalCatalog,
  type ContentData,
} from "../../src/learning/adapters/content/local-catalog";
import { createLocalQuiz, type QuizData } from "../../src/learning/adapters/content/local-quiz";
import { sampleContent } from "../../src/learning/adapters/content/data/catalog-data";
import { sampleQuiz } from "../../src/learning/adapters/content/data/quiz-data";

type DeepMutable<T> = { -readonly [K in keyof T]: DeepMutable<T[K]> };

function clone(): DeepMutable<ContentData> {
  return JSON.parse(JSON.stringify(sampleContent)) as DeepMutable<ContentData>;
}

function cloneQuiz(): DeepMutable<QuizData> {
  return JSON.parse(JSON.stringify(sampleQuiz)) as DeepMutable<QuizData>;
}

describe("P12 · Adaptador de contenido local", () => {
  it("entrega el catálogo de muestra con temas en orden del temario", () => {
    const catalog = createLocalCatalog(sampleContent);
    const data = catalog.readCatalog();
    expect(data.topics.map((t) => t.id)).toEqual([
      "concurrencia",
      "memoria",
      "runtime",
    ]);
    expect(data.concepts).toHaveLength(5);
    expect(data.lessons).toHaveLength(5);
    expect(data.labs).toHaveLength(5);
  });

  it("ordena los conceptos según el temario aunque llegen intercalados", () => {
    const data = clone();
    // Intercala temas pero conserva el orden interno de cada tema.
    const byId = new Map(data.concepts.map((c) => [c.id, c]));
    data.concepts = [
      byId.get("slices-capacidad")!,
      byId.get("canales-cierre")!,
      byId.get("planificacion-bloqueo")!,
      byId.get("espera-de-tareas")!,
      byId.get("exclusion-mutua")!,
    ];
    const catalog = createLocalCatalog(data);
    const concepts = catalog.readCatalog().concepts;
    const topicIndex = new Map(
      catalog.readCatalog().topics.map((t, i) => [t.id, i]),
    );
    const indices = concepts.map((c) => topicIndex.get(c.topicId)!);
    expect(indices).toEqual([...indices].sort((a, b) => a - b));
    // El orden interno de cada tema se conserva.
    expect(
      concepts.filter((c) => c.topicId === "concurrencia").map((c) => c.id),
    ).toEqual(["canales-cierre", "espera-de-tareas", "exclusion-mutua"]);
  });

  it("expone el contenido enriquecido para las páginas", () => {
    const catalog = createLocalCatalog(sampleContent);
    const content = catalog.readContent();
    const lesson = content.lessons.find((l) => l.id === "leccion-slices-capacidad")!;
    expect(lesson.body.code).toContain("append");
    expect(lesson.body.question.length).toBeGreaterThan(0);
    const lab = content.labs.find((l) => l.id === "lab-slices-capacidad")!;
    expect(lab.answer.length).toBeGreaterThan(0);
  });

  it("IDs duplicados detienen la compilación con el ID afectado", () => {
    const data = clone();
    data.topics.push({ ...data.topics[0]! });
    expect(() => createLocalCatalog(data)).toThrow("concurrencia");

    const data2 = clone();
    data2.lessons.push({ ...data2.lessons[0]! });
    expect(() => createLocalCatalog(data2)).toThrow(data2.lessons[0]!.id);
  });

  it("referencias rotas de concepto detienen la compilación con el ID afectado", () => {
    const badTopic = clone();
    badTopic.concepts[0]!.topicId = "tema-fantasma";
    expect(() => createLocalCatalog(badTopic)).toThrow("canales-cierre");

    const badLesson = clone();
    badLesson.concepts[0]!.lessonId = "leccion-fantasma";
    expect(() => createLocalCatalog(badLesson)).toThrow("canales-cierre");

    const badLab = clone();
    badLab.concepts[0]!.labId = "lab-fantasma";
    expect(() => createLocalCatalog(badLab)).toThrow("canales-cierre");
  });

  it("asociaciones incoherentes entre lección, práctica y concepto se detectan", () => {
    const wrongLesson = clone();
    wrongLesson.lessons[0]!.conceptIds = ["otro-concepto"];
    expect(() => createLocalCatalog(wrongLesson)).toThrow("canales-cierre");

    const wrongLab = clone();
    wrongLab.labs[0]!.conceptId = "slices-capacidad";
    expect(() => createLocalCatalog(wrongLab)).toThrow("lab-canales-cierre");

    const unknownConcept = clone();
    unknownConcept.lessons[0]!.conceptIds = ["concepto-fantasma"];
    expect(() => createLocalCatalog(unknownConcept)).toThrow("concepto-fantasma");
  });

  it("una lección especial exige fuente original", () => {
    const data = clone();
    data.lessons[0]!.kind = "especial";
    expect(() => createLocalCatalog(data)).toThrow(data.lessons[0]!.id);
    data.lessons[0]!.source = { title: "Artículo", url: "https://example.com" };
    expect(() => createLocalCatalog(data)).not.toThrow();
  });
});

describe("P12 · Adaptador del banco del examen", () => {
  const catalog = createLocalCatalog(sampleContent);

  it("entrega versión, selección, variantes, claves y orden del catálogo", () => {
    const bank = createLocalQuiz(sampleQuiz, catalog).readQuiz();
    expect(bank.quizVersion).toBe(sampleQuiz.quizVersion);
    expect(bank.initialSelection).toEqual(sampleQuiz.selection);
    expect(bank.topicOrder).toEqual(["concurrencia", "memoria", "runtime"]);
    expect(bank.conceptOrder).toEqual(
      catalog.readCatalog().concepts.map((c) => c.id),
    );
    expect(bank.variants["slices-capacidad"]).toEqual(["q-r04-v2"]);
    expect(bank.questions.length).toBe(6);
  });

  it("pregunta con concepto desconocido detiene la compilación", () => {
    const data = cloneQuiz();
    data.questions[0]!.conceptId = "concepto-fantasma";
    expect(() => createLocalQuiz(data, catalog)).toThrow(data.questions[0]!.id);
  });

  it("clave fuera de las opciones detiene la compilación", () => {
    const data = cloneQuiz();
    data.questions[0]!.correctId = "z";
    expect(() => createLocalQuiz(data, catalog)).toThrow(data.questions[0]!.id);
  });

  it("opciones duplicadas dentro de una pregunta se detectan", () => {
    const data = cloneQuiz();
    data.questions[0]!.options.push({ id: "a", text: "repetida" });
    expect(() => createLocalQuiz(data, catalog)).toThrow(data.questions[0]!.id);
  });

  it("IDs de pregunta duplicados se detectan", () => {
    const data = cloneQuiz();
    data.questions.push({ ...data.questions[0]! });
    expect(() => createLocalQuiz(data, catalog)).toThrow(data.questions[0]!.id);
  });

  it("selección con ID desconocido, repetido o del mismo concepto se detecta", () => {
    const unknown = cloneQuiz();
    unknown.selection[0] = "q-fantasma";
    expect(() => createLocalQuiz(unknown, catalog)).toThrow("q-fantasma");

    const repeated = cloneQuiz();
    repeated.selection[1] = repeated.selection[0]!;
    expect(() => createLocalQuiz(repeated, catalog)).toThrow(repeated.selection[0]!);

    const sameConcept = cloneQuiz();
    sameConcept.selection = [...sameConcept.selection, "q-r04-v2"]; // concepto slices repetido
    expect(() => createLocalQuiz(sameConcept, catalog)).toThrow(
      "Banco: la selección repite el concepto de la pregunta «q-r04-v2»."
    );
  });

  it("variantes deben existir, ser del concepto declarado y no estar en la selección", () => {
    const missing = cloneQuiz();
    missing.variants["slices-capacidad"] = ["q-fantasma"];
    expect(() => createLocalQuiz(missing, catalog)).toThrow("q-fantasma");

    const wrongConcept = cloneQuiz();
    wrongConcept.variants["espera-de-tareas"] = ["q-r04-v2"];
    expect(() => createLocalQuiz(wrongConcept, catalog)).toThrow("q-r04-v2");

    const inSelection = cloneQuiz();
    inSelection.variants["slices-capacidad"] = ["q-r04"];
    expect(() => createLocalQuiz(inSelection, catalog)).toThrow("q-r04");

    const unknownConcept = cloneQuiz();
    unknownConcept.variants["concepto-fantasma"] = ["q-r04-v2"];
    expect(() => createLocalQuiz(unknownConcept, catalog)).toThrow("concepto-fantasma");
  });

  it("versión vacía se detecta", () => {
    const data = cloneQuiz();
    data.quizVersion = "";
    expect(() => createLocalQuiz(data, catalog)).toThrow("versión");
  });
});

describe("P12 · Mensajes de error exactos (detienen la compilación)", () => {
  it("los mensajes identifican tipo, ID y causa", () => {
    const dup = clone();
    dup.topics.push({ ...dup.topics[0]! });
    expect(() => createLocalCatalog(dup)).toThrow(
      "Catálogo: tema con ID duplicado «concurrencia»."
    );

    const badTopic = clone();
    badTopic.concepts[0]!.topicId = "tema-fantasma";
    expect(() => createLocalCatalog(badTopic)).toThrow(
      "Catálogo: concepto «canales-cierre» refiere el tema desconocido «tema-fantasma»."
    );

    const noSource = clone();
    noSource.lessons[0]!.kind = "especial";
    expect(() => createLocalCatalog(noSource)).toThrow(
      "Catálogo: la lección especial «leccion-canales-cierre» necesita su fuente original."
    );

    const catalog = createLocalCatalog(sampleContent);
    const badKey = cloneQuiz();
    badKey.questions[0]!.correctId = "z";
    expect(() => createLocalQuiz(badKey, catalog)).toThrow(
      "Banco: la clave de «q-r05» no es una de sus opciones."
    );

    const emptyVersion = cloneQuiz();
    emptyVersion.quizVersion = "";
    expect(() => createLocalQuiz(emptyVersion, catalog)).toThrow(
      "Banco: la versión del examen no puede estar vacía."
    );

    const dupQuestion = cloneQuiz();
    dupQuestion.questions.push({ ...dupQuestion.questions[0]! });
    expect(() => createLocalQuiz(dupQuestion, catalog)).toThrow(
      "Banco: pregunta con ID duplicado «q-r05»."
    );

    const wrongVariant = cloneQuiz();
    wrongVariant.variants["espera-de-tareas"] = ["q-r04-v2"];
    expect(() => createLocalQuiz(wrongVariant, catalog)).toThrow(
      "Banco: la variante «q-r04-v2» no evalúa el concepto «espera-de-tareas»."
    );

    const inSelection = cloneQuiz();
    inSelection.variants["slices-capacidad"] = ["q-r04"];
    expect(() => createLocalQuiz(inSelection, catalog)).toThrow(
      "Banco: la variante «q-r04» ya forma parte de la selección inicial."
    );
  });
});

describe("P12 · Validaciones aisladas con mensaje exacto", () => {
  const catalog = createLocalCatalog(sampleContent);

  it("duplicados de concepto, lección y práctica nombran su tipo", () => {
    const dupConcept = clone();
    dupConcept.concepts.push({ ...dupConcept.concepts[0]! });
    expect(() => createLocalCatalog(dupConcept)).toThrow(
      "Catálogo: concepto con ID duplicado «canales-cierre»."
    );
    const dupLesson = clone();
    dupLesson.lessons.push({ ...dupLesson.lessons[0]! });
    expect(() => createLocalCatalog(dupLesson)).toThrow(
      "Catálogo: lección con ID duplicado «leccion-canales-cierre»."
    );
    const dupLab = clone();
    dupLab.labs.push({ ...dupLab.labs[0]! });
    expect(() => createLocalCatalog(dupLab)).toThrow(
      "Catálogo: práctica con ID duplicado «lab-canales-cierre»."
    );
  });

  it("lección que lista un concepto que apunta a otra lección se detecta", () => {
    const data = clone();
    // La lección de espera lista también canales-cierre, que apunta a otra.
    data.lessons[1]!.conceptIds = ["espera-de-tareas", "canales-cierre"];
    expect(() => createLocalCatalog(data)).toThrow(
      "Catálogo: concepto «canales-cierre» no apunta a la lección «leccion-espera-de-tareas»."
    );
  });

  it("práctica cuyo concepto no la referencia se detecta con su mensaje", () => {
    const data = clone();
    data.labs[0]!.conceptId = "slices-capacidad";
    expect(() => createLocalCatalog(data)).toThrow(
      "Catálogo: práctica «lab-canales-cierre» no corresponde al concepto «slices-capacidad»."
    );
  });

  it("práctica con concepto desconocido se detecta", () => {
    const data = clone();
    data.labs[0]!.conceptId = "concepto-fantasma";
    expect(() => createLocalCatalog(data)).toThrow(
      "Catálogo: práctica «lab-canales-cierre» no corresponde al concepto «concepto-fantasma»."
    );
  });

  it("concepto cuya lección existe pero no lo lista se detecta", () => {
    const data = clone();
    // Aislar el chequeo del bucle de conceptos: la lección original ya no
    // lista a canales-cierre y este apunta a la lección de espera.
    data.lessons[0]!.conceptIds = [];
    data.concepts[0]!.lessonId = "leccion-espera-de-tareas";
    expect(() => createLocalCatalog(data)).toThrow(
      "Catálogo: concepto «canales-cierre» no enlaza con la lección «leccion-espera-de-tareas»."
    );
  });

  it("concepto cuya práctica existe pero es de otro concepto se detecta", () => {
    const data = clone();
    // Aislar el chequeo: retirar la práctica original del catálogo.
    data.labs = data.labs.filter((l) => l.id !== "lab-canales-cierre");
    data.concepts[0]!.labId = "lab-slices-capacidad";
    expect(() => createLocalCatalog(data)).toThrow(
      "Catálogo: concepto «canales-cierre» no enlaza con la práctica «lab-slices-capacidad»."
    );
  });

  it("variante de concepto desconocido y variante inexistente: mensajes exactos", () => {
    const unknownConcept = cloneQuiz();
    unknownConcept.variants["concepto-fantasma"] = ["q-r04-v2"];
    expect(() => createLocalQuiz(unknownConcept, catalog)).toThrow(
      "Banco: variantes del concepto desconocido «concepto-fantasma»."
    );
    const missing = cloneQuiz();
    missing.variants["slices-capacidad"] = ["q-fantasma"];
    expect(() => createLocalQuiz(missing, catalog)).toThrow(
      "Banco: variante con pregunta desconocida «q-fantasma»."
    );
    const dupOption = cloneQuiz();
    dupOption.questions[0]!.options.push({ id: "a", text: "repetida" });
    expect(() => createLocalQuiz(dupOption, catalog)).toThrow(
      "Banco: pregunta «q-r05» con opción duplicada «a»."
    );
    const unknownSelection = cloneQuiz();
    unknownSelection.selection[0] = "q-fantasma";
    expect(() => createLocalQuiz(unknownSelection, catalog)).toThrow(
      "Banco: la selección refiere la pregunta desconocida «q-fantasma»."
    );
    const repeatedConcept = cloneQuiz();
    repeatedConcept.selection = [...repeatedConcept.selection, "q-r04-v2"];
    expect(() => createLocalQuiz(repeatedConcept, catalog)).toThrow(
      "Banco: la selección repite el concepto de la pregunta «q-r04-v2»."
    );
  });
});
