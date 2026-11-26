import { syllabusChapters } from './syllabus-data.mjs';

const byName = new Map(
  syllabusChapters.map((chapter) => [`${chapter.subject}::${chapter.name}`, chapter]),
);

function chapter(subject, name) {
  const result = byName.get(`${subject}::${name}`);
  if (!result) throw new Error(`Unknown syllabus chapter "${name}" for ${subject}.`);
  return result;
}

function has(text, pattern) {
  return pattern.test(text);
}

function mapPhysics(text) {
  if (has(text, /uncertainty|percentage error|absolute error|significant figures|least count/)) {
    return 'Errors in Measurement';
  }
  if (has(text, /measured length|measurement error|percentage uncertainty/)) {
    return 'Errors in Measurement';
  }
  if (has(text, /young.s modulus|stress|strain|elasticity|wire of length/)) {
    return 'Mechanical Properties of Solids';
  }
  if (has(text, /viscosity|surface tension|bernoulli|buoyant|fluid pressure|pascal.s law|capillary/)) {
    return 'Mechanical Properties of Fluids';
  }
  if (has(text, /thermal expansion|calorimetry|specific heat|latent heat|heat transfer|conduction|convection/)) {
    return 'Thermal Properties of Matter';
  }
  if (has(text, /electromagnetic wave/)) return 'Electromagnetic Waves';
  if (has(text, /alternating current|\bac circuit\b|\brms\b|impedance|transformer/)) {
    return 'Alternating Current';
  }
  if (has(text, /induced emf|induction|magnetic flux|flux linked|faraday.s law/)) {
    return 'Electromagnetic Induction';
  }
  if (has(text, /capacitor|capacitance/)) return 'Capacitance';
  if (has(text, /resistor|resistance|equivalent resistance|current drawn|ideal battery/)) {
    return 'Current Electricity';
  }
  if (has(text, /qvbsin|lorentz force|charged particle.*magnetic field|orbit radius|magnetic field.*charge/)) {
    return 'Moving Charges and Magnetism';
  }
  if (has(text, /magnetic dipole|bar magnet|magnetisation|magnetization|magnetic moment/)) {
    return 'Magnetism and Matter';
  }
  if (has(text, /coulomb|electrostatic|electric field|charges .* separated|charge.*potential/)) {
    return 'Electrostatics';
  }
  if (has(text, /interference|diffraction|young.s double slit|wave optics|polarisation|polarization/)) {
    return 'Wave Optics';
  }
  if (has(text, /convex lens|concave lens|mirror|image distance|refraction|ray optics/)) {
    return 'Ray Optics';
  }
  if (has(text, /de broglie|photoelectric|photon|work function|matter wave/)) {
    return 'Dual Nature of Radiation and Matter';
  }
  if (has(text, /radioactive|half.life|nuclear binding|fission|fusion|undecayed nuclei/)) {
    return 'Nuclei';
  }
  if (has(text, /bohr|hydrogen.like|energy level|atomic spectrum/)) return 'Atoms';
  if (has(text, /semiconductor|diode|transistor|logic gate|p.n junction/)) {
    return 'Semiconductor Electronics';
  }
  if (has(text, /gravitational force|gravitational potential|gravitational field|taking g=.*m² kg/)) {
    return 'Gravitation';
  }
  if (has(text, /centre of mass|center of mass|coefficient of restitution|collides head.on|collision/)) {
    return 'Centre of Mass';
  }
  if (has(text, /moment of inertia|rotational kinetic|angular acceleration|rolling without slipping|pulley whose i\/r/)) {
    return 'Rotational Motion';
  }
  if (has(text, /moves in a circle|circular motion|centripetal|angular momentum about the centre/)) {
    return 'Circular Motion';
  }
  if (has(text, /friction|rough surface|rough incline|coefficient of kinetic/)) return 'Friction';
  if (has(text, /net work done|work done|maximum compression|kinetic energy|power/)) {
    return 'Work, Power and Energy';
  }
  if (has(text, /initial velocity|displacement during the .* second|uniform acceleration|kinematics/)) {
    return 'Kinematics';
  }
  if (has(text, /simple pendulum|\bshm\b|performs shm|spring constant.*amplitude|time period/)) {
    return 'Simple Harmonic Motion';
  }
  if (has(text, /sound wave|wave speed|wavelength|frequency of a wave|standing wave/)) return 'Waves';
  if (has(text, /quantity is defined|dimensions|dimensional formula|unit conversion/)) {
    return 'Units and Measurements';
  }
  return null;
}

function mapChemistry(text) {
  if (has(text, /quantum number|azimuthal|magnetic quantum|principal quantum|spin quantum/)) {
    return 'Quantum Numbers';
  }
  if (has(text, /hydrogen.like|transition n=|energy required for transition|bohr energy/)) {
    return 'Atomic Structure';
  }
  if (has(text, /isotope|average atomic mass|atomic structure|electron configuration/)) {
    return 'Atomic Structure';
  }
  if (has(text, /formal charge|lewis|hybridization|bond angle|bond order|molecular shape/)) {
    return 'Chemical Bonding';
  }
  if (has(text, /atomic number.*period|period number|periodic trend|group number/)) {
    return 'Classification of Elements and Periodicity';
  }
  if (has(text, /ideal gas|gas sample|gas mixture|van der waals|pv =|pv=nrt/)) {
    return 'States of Matter';
  }
  if (has(text, /delta u|δu|delta h|δh|enthalpy|system absorbs.*heat|thermodynamics/)) {
    return 'Chemical Thermodynamics';
  }
  if (has(text, /buffer|ph\s*=|\[h\+\]|hydrogen.ion concentration|ksp|solubility product|weak acid|weak base/)) {
    return 'Ionic Equilibrium';
  }
  if (has(text, /equilibrium|kc\s*=|dissociated|le chatelier/)) return 'Chemical Equilibrium';
  if (has(text, /xo4|oxoanion|oxidation state|oxidation number/)) return 'Redox Reactions';
  if (has(text, /e°|e0cell|galvanic cell|electrolytic cell|faraday|electrode|nernst|electrons.*reduce|current.*passed.*cell/)) {
    return 'Electrochemistry';
  }
  if (has(text, /molality|molarity|osmotic pressure|freezing.point depression|boiling.point elevation|colligative|mole fraction|solution contains/)) {
    return 'Solutions';
  }
  if (has(text, /rate constant|first.order|zero.order|reaction rate|half.life/)) {
    return 'Chemical Kinetics';
  }
  if (has(text, /isomer|chirality|stereoisomer|geometrical isomer/)) return 'Isomerism';
  if (has(text, /mechanism|sn1|sn2|e1 reaction|e2 reaction|nucleophile|electrophile|carbocation/)) {
    return 'Reaction Mechanism';
  }
  if (has(text, /dbe|degree of unsaturation|inductive effect|resonance|hyperconjugation/)) {
    return 'General Organic Chemistry (GOC)';
  }
  if (has(text, /haloarene|aryl halide/)) return 'Haloarenes';
  if (has(text, /haloalkane|monohaloalkane|alkyl halide|monohalo/)) return 'Haloalkanes';
  if (has(text, /phenol/)) return 'Phenols';
  if (has(text, /ether/)) return 'Ethers';
  if (has(text, /alcohol|monohydric/)) return 'Alcohols';
  if (has(text, /aldehyde/)) return 'Aldehydes';
  if (has(text, /ketone/)) return 'Ketones';
  if (has(text, /carboxylic acid|carboxy group/)) return 'Carboxylic Acids';
  if (has(text, /amine/)) return 'Amines';
  if (has(text, /oligosaccharide|glycosidic|glucose|carbohydrate|amino acid|protein/)) {
    return 'Biomolecules';
  }
  if (has(text, /alkane|alkene|alkyne|hydrocarbon|combustion.*carbon atoms/)) {
    return 'Hydrocarbons';
  }
  if (has(text, /impure sample|impurity.*mass|percentage purity|titrated|amount of acid in mmol/)) {
    return 'Quantitative Analysis';
  }
  if (has(text, /purification|crystallization|distillation|chromatography|sublimation/)) {
    return 'Purification of Organic Compounds';
  }
  if (has(text, /salt analysis|qualitative analysis|anion|cation|flame test/)) {
    return /salt analysis|salt.*cation|salt.*anion/.test(text)
      ? 'Salt Analysis'
      : 'Qualitative Analysis';
  }
  if (has(text, /practical chemistry|chemical test|laboratory experiment/)) return 'Practical Chemistry';
  if (has(text, /p.block|group 13|group 14|group 15|group 16|group 17|group 18|xo4/)) {
    return 'p-Block Elements';
  }
  if (has(text, /free high.spin d|d.and f.block|transition metal.*unpaired/)) {
    return 'd- and f-Block Elements';
  }
  if (has(text, /coordination|complex ion|octahedral|ligand|m\(nh3\)|unpaired electrons.*complex/)) {
    return 'Coordination Compounds';
  }
  if (has(text, /molar mass|moles|limiting reagent|stoichiometr|total moles|molar amount/)) {
    return 'Some Basic Concepts of Chemistry (Mole Concept)';
  }
  return null;
}

function mapMathematics(text, sourceLabel) {
  if (has(text, /finite sets|union of sets|intersection of sets|power set/)) return 'Sets';
  if (has(text, /inverse trigonometric|arctan|arcsin|arccos|sin⁻¹|cos⁻¹/)) {
    return 'Inverse Trigonometric Functions';
  }
  if (has(text, /how many solutions.*(?:sin|cos|tan)|solve.*(?:sin|cos|tan)|trigonometric equation/)) {
    return 'Trigonometric Equations';
  }
  if (has(text, /tan θ|sec²|trigonometric ratio|trigonometric identity|sin θ|cos θ/)) {
    return 'Trigonometric Ratios and Identities';
  }
  if (has(text, /hyperbola|eccentricity.*hyperbola/)) return 'Hyperbola';
  if (has(text, /ellipse|eccentricity.*ellipse/)) return 'Ellipse';
  if (has(text, /parabola|focus.*directrix/)) return 'Parabola';
  if (has(text, /circle|radius of the circle|equation of a circle/)) return 'Circles';
  if (has(text, /plane|three.dimension|3d geometry|distance of p\(.*?,.*?,/)) {
    return 'Three-Dimensional Geometry';
  }
  if (has(text, /vector|dot product|cross product|magnitude of vector/)) return 'Vectors';
  if (has(text, /determinant|det\s*\[|det\(/)) return 'Determinants';
  if (has(text, /matrix|matrices/)) return 'Matrices';
  if (has(text, /probability|events a and b|p\(a\)|p\(b\)/)) return 'Probability';
  if (has(text, /arithmetic mean|variance|standard deviation|median|mode|population variance/)) {
    return 'Statistics';
  }
  if (has(text, /mathematical reasoning|statement.*true|logical operation/)) {
    return 'Mathematical Reasoning';
  }
  if (has(text, /quadratic|discriminant|roots of|difference of its roots/)) {
    return 'Quadratic Equations';
  }
  if (has(text, /complex|z\s*=|modulus of z|\|z\|/)) return 'Complex Numbers';
  if (has(text, /logarithm|log\s*\(/)) return 'Logarithms';
  if (has(text, /permutation|combination|arrangement|selected from .* distinct|ordered selection/)) {
    return 'Permutations and Combinations';
  }
  if (has(text, /binomial|coefficient of x|coefficient.*\(.*\+.*x/)) return 'Binomial Theorem';
  if (has(text, /arithmetic progression|\bap\b|geometric progression|\bgp\b|sequence|sum of the first/)) {
    return 'Sequence and Series';
  }
  if (has(text, /limit/)) return 'Limits';
  if (has(text, /continuity|continuous/)) return 'Continuity';
  if (has(text, /differentiability|differentiable/)) return 'Differentiability';
  if (has(text, /minimum value|maximum value|increasing|decreasing|tangent.*normal/)) {
    return 'Applications of Derivatives';
  }
  if (has(text, /derivative|differentiat|f′|f'/)) return 'Differentiation';
  if (has(text, /area under|area bounded|area between/)) return 'Area Under Curves';
  if (has(text, /dy\/dx|differential equation/)) return 'Differential Equations';
  if (has(text, /definite integral|∫.*(?:_|[⁰¹²³⁴⁵⁶⁷⁸⁹])/)) return 'Definite Integration';
  if (has(text, /integral|∫/)) return 'Indefinite Integration';
  if (has(text, /straight line|slope|distance between p\(|coordinate geometry|line through/)) {
    return 'Straight Lines';
  }
  if (has(text, /relation|function|domain|range/)) return 'Relations and Functions';
  if (has(text, /finite sets/)) return 'Sets';
  const fallback = {
    'Sets, Relations and Functions': 'Sets',
  }[sourceLabel];
  return fallback || null;
}

export function classifyQuestion(row) {
  const text = `${row.question || ''} ${row.solution || ''}`.toLowerCase();
  const sourceLabel = row.chapter || row.topic || '';
  let name;
  if (row.subject === 'Physics') name = mapPhysics(text);
  else if (row.subject === 'Chemistry') name = mapChemistry(text);
  else if (row.subject === 'Mathematics') name = mapMathematics(text, sourceLabel);
  else throw new Error(`${row.id || 'Question'} has an unsupported subject "${row.subject}".`);

  if (!name) {
    throw new Error(
      `${row.id || 'Question'} (${row.subject}) could not be mapped: ${(row.question || '').slice(0, 180)}`,
    );
  }
  return chapter(row.subject, name);
}
