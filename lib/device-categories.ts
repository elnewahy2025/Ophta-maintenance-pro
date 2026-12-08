export const OTHER_DEVICE_CATEGORY = "Other";

export const DEVICE_CATEGORY_GROUPS: { label: string; options: string[] }[] = [
  {
    label: "Refraction & vision",
    options: [
      "Autorefractor / Keratometer",
      "Phoropter / Refractor",
      "Retinoscope",
      "Trial Lens Set / Trial Frame",
      "Prism Bar / Trial Prism Set",
      "Lensmeter / Focimeter",
      "Visual Acuity Chart / Test Projector",
      "Color Vision / Contrast Sensitivity Test",
      "Pupillometer"
    ]
  },
  {
    label: "Anterior segment",
    options: [
      "Slit Lamp Biomicroscope",
      "Corneal Topographer / Tomographer",
      "Pachymeter",
      "Specular Microscope",
      "Gonioscopy Lens",
      "Anterior Segment Camera",
      "Ophthalmic Exophthalmometer"
    ]
  },
  {
    label: "Glaucoma & visual field",
    options: ["Tonometer", "Visual Field Analyzer / Perimeter"]
  },
  {
    label: "Retina & imaging",
    options: [
      "Optical Coherence Tomography (OCT)",
      "OCT Angiography (OCT-A)",
      "Fundus Camera / Retinal Camera",
      "Fundus Angiography System",
      "Ophthalmic Ultrasound (A-scan / B-scan)",
      "Ultrasound Biomicroscope (UBM)",
      "Optical Biometer",
      "Electroretinography (ERG) / VEP"
    ]
  },
  {
    label: "Surgical & laser",
    options: [
      "Surgical Microscope",
      "Phacoemulsification System",
      "Vitrectomy System",
      "YAG Laser",
      "Excimer Laser",
      "Femtosecond Laser",
      "Argon / Diode Laser",
      "Corneal Cross-Linking (CXL) System",
      "Cryotherapy Unit"
    ]
  },
  {
    label: "Examination room & support",
    options: [
      "Ophthalmic Examination Chair & Stand",
      "Direct Ophthalmoscope",
      "Indirect Ophthalmoscope",
      "Synoptophore / Orthoptic Equipment",
      "Low Vision Aid",
      "Ophthalmic Diagnostic Set",
      "Autoclave / Sterilizer",
      "Ophthalmic Surgical Instruments"
    ]
  },
  { label: "Custom", options: [OTHER_DEVICE_CATEGORY] }
];

export const DEVICE_CATEGORIES = DEVICE_CATEGORY_GROUPS.flatMap((group) => group.options);

export const DEFAULT_DEVICE_CATEGORY = "Slit Lamp Biomicroscope";

export const DEVICE_CATEGORY_MAX_LENGTH = 80;
