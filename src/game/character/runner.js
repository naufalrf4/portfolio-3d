import { pilots } from '../../shared/pilots.js';
import * as T from 'three';
import { finish, tailor } from './runner-geometry.js';
import { buildOutfit, toolGrips } from './outfits.js';

const ink = finish(0x111021),
  navy = finish(0x232343),
  fold = finish(0x373456);
const slate = finish(0x575276),
  carbon = finish(0x19182a, 0.65, 0.17);
const shell = finish(0xebe0c6, 0.65),
  white = finish(0xe1d1be, 0.61, 0.04, 0.02);
const rust = finish(0x90442f),
  skin = finish(0xcb744e),
  light = finish(0xf5a369);
const hair = finish(0x151522),
  lock = finish(0x2b2733);
const alloy = finish(0x8891a8, 0.32, 0.8),
  rubber = finish(0x181528, 0.98);
const red = finish(0x09030a, 0.58, 0.08, 0.04, 1);
const darkRed = finish(0x190a21, 0.79, 0.06, 0, 0.46);
const glow = finish(0x08202a, 0.23, 0.19, 1.75, -1);
const glass = finish(0x10182b, 0.15, 0.68, 0.12, -0.13);
const sides = [-1, 1];

function makeBones(root) {
  const bones = {};
  const attach = (name, parent, x, y, z = 0) => {
    const bone = new T.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    parent.add(bone);
    bones[name] = bone;
    return bone;
  };
  const hips = attach('hips', root, 0, 1);
  const torso = attach('torso', hips, 0, 0.04);
  attach('head', torso, 0, 0.57, 0.012);
  // Local +Z faces forward. Left is the athlete’s anatomical left, along +X.
  for (const s of sides) {
    const side = s > 0 ? 'left' : 'right';
    const upper = attach(side + 'Arm', torso, s * 0.267, 0.46);
    const lower = attach(side + 'Forearm', upper, 0, -0.32);
    attach(side + 'Hand', lower, 0, -0.28);
    const thigh = attach(side + 'Thigh', hips, s * 0.122, 0);
    const shin = attach(side + 'Shin', thigh, 0, -0.44);
    attach(side + 'Foot', shin, 0, -0.44);
  }
  root.updateMatrixWorld(true);
  return bones;
}

function buildHead({ portrait, oval, box, cord, rod }, compact) {
  // Landmarks in the 400px crop of nauatdev-avatar-pp. Its chin is (202,390).
  const unit = 0.00082;
  const toX = (px) => (px - 202) * unit;
  const toY = (py) => 0.02 + (390 - py) * unit;
  const bump = (x, y, sx, sy) => Math.exp(-((x / sx) ** 2 + (y / sy) ** 2));
  portrait(
    finish(0xd08a66, 0.87, 0, 0.25),
    [
      [0.016, 0.008, 0.013, 0, 0.094],
      [0.02, 0.018, 0.022, 0, 0.088],
      [0.031, 0.044, 0.052, 0, 0.063],
      [0.05, 0.071, 0.072, 0, 0.047],
      [0.069, 0.089, 0.087, 0, 0.035],
      [0.08, 0.098, 0.094, 0, 0.027],
      [0.093, 0.105, 0.1, 0, 0.021],
      [0.106, 0.112, 0.109, 0, 0.014],
      [0.118, 0.118, 0.116, 0, 0.01],
      [0.123, 0.121, 0.119, 0, 0.009],
      [0.13, 0.123, 0.121, 0, 0.008],
      [0.135, 0.125, 0.123, 0, 0.007],
      [0.149, 0.128, 0.126, 0, 0.005],
      [0.162, 0.13, 0.127, 0, 0.005],
      [0.18, 0.134, 0.129, 0, 0.002],
      [0.201, 0.135, 0.13, 0, 0],
      [0.224, 0.133, 0.131, 0, -0.003],
      [0.264, 0.126, 0.123, 0, -0.005],
      [0.308, 0.105, 0.11, 0, -0.01],
      [0.33, 0.067, 0.078, 0, -0.045],
    ],
    (p) => {
      const { x, y, z } = p;
      const weight = T.MathUtils.smoothstep(z, 0.018, 0.071);
      if (weight) {
        const cheek = bump(Math.abs(x) - 0.057, y - 0.134, 0.045, 0.023);
        const eye = bump(Math.abs(x) - 0.063, y - 0.174, 0.038, 0.021);
        const tip = bump(x, y - 0.128, 0.022, 0.014);
        const bridge = bump(x, y - 0.15, 0.014, 0.031);
        const lips = bump(x, y - 0.083, 0.041, 0.014);
        p.z += weight * (0.007 * cheek - 0.005 * eye + 0.021 * tip + 0.012 * bridge + 0.009 * lips);
      }
      return [
        (202 + x / unit) / 400,
        T.MathUtils.clamp((10 + (y - 0.02) / unit) / 400, 0, 1),
        weight,
      ];
    }
  );
  // The sheet shows a short tapered nape and layered quiff swept to the right.
  oval(hair, [0, 0.268, -0.039], [0.158, 0.135, 0.15]);
  oval(hair, [0, 0.185, -0.073], [0.135, 0.094, 0.096]);
  oval(lock, [-0.018, 0.34, 0.027], [0.147, 0.075, 0.097], [0, 0, 0.36]);
  oval(hair, [0.018, 0.392, 0.031], [0.078, 0.048, 0.054]);
  const strands = [
    [
      [-0.145, 0.21, 0.039],
      [-0.129, 0.274, 0.09],
      [-0.061, 0.301, 0.126],
      [0.044, 0.326, 0.131],
      [0.103, 0.301, 0.075],
    ],
    [
      [-0.156, 0.265, 0.043],
      [-0.105, 0.322, 0.095],
      [-0.009, 0.364, 0.112],
      [0.074, 0.36, 0.093],
      [0.108, 0.295, 0.06],
    ],
    [
      [-0.16, 0.311, 0.01],
      [-0.083, 0.368, 0.05],
      [0.012, 0.399, 0.042],
      [0.083, 0.389, 0.025],
      [0.114, 0.303, -0.002],
    ],
    [
      [-0.152, 0.334, -0.029],
      [-0.083, 0.376, -0.02],
      [0.022, 0.397, -0.013],
      [0.084, 0.385, -0.03],
      [0.115, 0.31, -0.063],
    ],
  ];
  strands.forEach((strand, i) =>
    cord(i % 2 ? lock : hair, strand, [0.029, 0.037, 0.04, 0.03][i], 0.002, true)
  );
  if (!compact) {
    const highlight = finish(0x41353c, 0.49);
    for (const strand of strands.slice(0, 3)) {
      cord(
        highlight,
        strand.map(([x, y, z]) => [x, y + 0.01, z + 0.029]),
        0.003,
        0,
        true
      );
    }
  }
  for (const s of sides) {
    cord(
      hair,
      [
        [s * 0.131, 0.19, 0.056],
        [s * 0.133, 0.263, 0.059],
        [s * 0.119, 0.317, 0.031],
        [s * 0.051, 0.351, 0.003],
      ],
      0.032,
      0.002,
      true
    );
    for (let i = 0; i < 4; i++) {
      const angle = 0.22 + i * 0.36;
      const x = s * Math.sin(angle),
        z = -Math.cos(angle);
      cord(
        i % 2 ? lock : hair,
        [
          [x * 0.121, 0.113, -0.057 + z * 0.085],
          [x * 0.148, 0.192, -0.042 + z * 0.136],
          [x * 0.148, 0.269, -0.037 + z * 0.136],
          [x * 0.111, 0.342, -0.027 + z * 0.102],
          [x * 0.052, 0.388, -0.009 + z * 0.042],
        ],
        0.024,
        0.001,
        true
      );
    }
    // Side plates, concentric ear pads and physical hinge tubes.
    const disk = (material, x1, x2, radius, end = radius) =>
      rod(
        material,
        [s * x1, 0.166, -0.026],
        [s * x2, 0.166, -0.026],
        radius,
        end,
        0.002,
        compact ? 12 : 20
      );
    disk(rubber, 0.107, 0.149, 0.078, 0.087);
    disk(red, 0.148, 0.181, 0.087, 0.077);
    disk(ink, 0.181, 0.188, 0.065);
    disk(glow, 0.188, 0.192, 0.051);
    disk(carbon, 0.192, 0.196, 0.041);
    rod(white, [s * 0.197, 0.149, -0.037], [s * 0.197, 0.184, -0.018], 0.004, 0.004, 0.0006);
    box(alloy, [s * 0.159, 0.243, -0.022], [0.028, 0.056, 0.047], [0, 0, s * 0.13], 0.008);
    box(red, [s * 0.155, 0.269, -0.021], [0.04, 0.048, 0.057], [0, 0, s * 0.19], 0.01);

    // Project the thin wire rims above the original lenses, following the cheeks.
    const rim = [];
    const cx = s < 0 ? 126 : 280,
      cy = s < 0 ? 193 : 201;
    for (let i = 0; i <= 12; i++) {
      const angle = (i * Math.PI) / 6;
      const x = toX(cx + 66.1 * Math.cos(angle));
      const y = toY(cy + 57.2 * Math.sin(angle) + 2.1 * Math.cos(angle));
      rim.push([x, y, 0.139 - 0.06 * Math.abs(x / 0.13) ** 2.5]);
    }
    cord(ink, rim, 0.0021, 0.0004);
    cord(
      alloy,
      [
        [s * 0.118, 0.178 - s * 0.003, 0.093],
        [s * 0.132, 0.181, 0.077],
        [s * 0.141, 0.17, 0.004],
      ],
      0.0028,
      0.0006
    );
  }
  cord(
    ink,
    [
      [-0.01, 0.193, 0.139],
      [0.001, 0.197, 0.141],
      [0.013, 0.191, 0.139],
    ],
    0.0021,
    0.0004
  );
  cord(
    red,
    [
      [-0.163, 0.245, -0.023],
      [-0.104, 0.31, -0.03],
      [0, 0.33, -0.06],
      [0.104, 0.31, -0.03],
      [0.163, 0.245, -0.023],
    ],
    0.013,
    0.003
  );
}

function neck({ loft }) {
  loft(rust, [
    [0.464, 0.087, 0.073],
    [0.597, 0.074, 0.069, 0, 0.014],
    [0.647, 0.066, 0.058, 0, 0.014],
  ]);
  loft(
    ink,
    [
      [0.47, 0.139, 0.11],
      [0.511, 0.112, 0.093, 0, 0.009],
      [0.55, 0.092, 0.077, 0, 0.013],
    ],
    0.82,
    0.003
  );
  loft(
    fold,
    [
      [0.523, 0.108, 0.089, 0, 0.01],
      [0.536, 0.103, 0.086, 0, 0.012],
    ],
    0.82,
    0.001
  );
}

function buildJacket({ loft, box, cord, rod }, compact) {
  loft(
    navy,
    [
      [-0.075, 0.194, 0.124, 0, 0],
      [-0.029, 0.23, 0.143, 0, -0.01],
      [0.026, 0.227, 0.142, 0, -0.008],
      [0.107, 0.197, 0.123, 0.004, 0],
      [0.19, 0.212, 0.13, -0.009, 0.006],
      [0.322, 0.237, 0.15, 0, 0.008],
      [0.432, 0.255, 0.145, 0, -0.007],
      [0.486, 0.223, 0.113, 0, 0],
      [0.51, 0.129, 0.1, 0, 0],
    ],
    0.73,
    0.007
  );
  loft(
    ink,
    [
      [-0.091, 0.194, 0.128],
      [-0.047, 0.201, 0.129],
      [-0.034, 0.22, 0.135],
    ],
    0.76
  );
  loft(
    red,
    [
      [-0.063, 0.203, 0.133],
      [-0.053, 0.204, 0.135],
    ],
    0.76,
    0.0008
  );
  // Thick folded hood flaring over the scapulae, with a turned-out binding.
  loft(
    darkRed,
    [
      [0.313, 0.043, 0.026, 0, -0.165],
      [0.372, 0.16, 0.066, 0, -0.15],
      [0.448, 0.224, 0.087, 0, -0.122],
      [0.528, 0.191, 0.089, 0, -0.091],
      [0.588, 0.116, 0.051, 0, -0.074],
    ],
    0.78,
    0.005
  );
  cord(
    red,
    [
      [-0.181, 0.466, 0.033],
      [-0.183, 0.517, -0.101],
      [-0.125, 0.504, -0.206],
      [0, 0.46, -0.234],
      [0.125, 0.504, -0.206],
      [0.183, 0.517, -0.101],
      [0.181, 0.466, 0.033],
    ],
    0.042,
    0.004
  );
  cord(
    ink,
    [
      [-0.152, 0.486, 0.036],
      [-0.111, 0.551, -0.1],
      [0, 0.551, -0.18],
      [0.111, 0.551, -0.1],
      [0.152, 0.486, 0.036],
    ],
    0.03,
    0.003
  );
  cord(
    fold,
    [
      [-0.213, 0.438, -0.11],
      [-0.13, 0.412, -0.202],
      [0, 0.358, -0.221],
      [0.13, 0.412, -0.202],
      [0.213, 0.438, -0.11],
    ],
    0.011,
    0.001
  );
  for (const s of sides) {
    cord(
      red,
      [
        [s * 0.161, 0.512, -0.044],
        [s * 0.15, 0.489, 0.071],
        [s * 0.098, 0.453, 0.134],
        [s * 0.014, 0.42, 0.143],
      ],
      0.033,
      0.004
    );
    const cordX = s * 0.084;
    cord(
      shell,
      [
        [cordX, 0.464, 0.157],
        [s * 0.073, 0.402, 0.168],
        [s * 0.08, 0.318, 0.174],
        [s * 0.064, 0.287, 0.17],
      ],
      0.004,
      0.0008
    );
    rod(alloy, [s * 0.064, 0.291, 0.17], [s * 0.061, 0.267, 0.167], 0.005, 0.005, 0.0004);
    // Welt pockets with taped seams and small bartacks.
    cord(
      ink,
      [
        [s * 0.158, 0.077, 0.097],
        [s * 0.121, 0.123, 0.117],
        [s * 0.099, 0.161, 0.13],
      ],
      0.008,
      0.001
    );
    if (!compact) rod(red, [s * 0.148, 0.078, 0.109], [s * 0.163, 0.091, 0.103], 0.004, 0.004, 0);
    rod(fold, [s * 0.039, 0.022, 0.142], [s * 0.187, 0.07, 0.082], 0.012, 0.002, 0.001);
    rod(fold, [s * 0.166, 0.249, 0.116], [s * 0.211, 0.216, 0.056], 0.011, 0.001, 0.001);
    rod(ink, [s * 0.192, 0.013, -0.098], [s * 0.096, 0.052, -0.136], 0.01, 0.004, 0.001);
  }
  cord(
    ink,
    [
      [0, -0.051, 0.148],
      [0, 0.085, 0.128],
      [0, 0.303, 0.162],
      [0, 0.44, 0.145],
    ],
    0.008,
    0.001
  );
  box(alloy, [0, 0.345, 0.172], [0.015, 0.038, 0.012]);
  box(shell, [-0.144, 0.33, 0.14], [0.064, 0.057, 0.009], [0, -0.47, 0], 0.003);
  box(ink, [-0.146, 0.33, 0.144], [0.048, 0.041, 0.01], [0, -0.47, 0]);
  box(glow, [-0.147, 0.331, 0.152], [0.025, 0.009, 0.007], [0, -0.47, 0.12]);

  // The double command prompt is readable from the chase camera. It sits on a
  // raised black yoke so it stays clear of the folded hood and diagonal harness.
  box(ink, [0, 0.199, -0.155], [0.282, 0.19, 0.029], [-0.07, 0, 0], 0.021, 0.003);
  for (const x of [0.069, -0.012]) {
    for (const s of sides) {
      const color = x > 0 ? red : glow;
      rod(
        color,
        [x + 0.035, 0.2 + s * 0.053, -0.178],
        [x - 0.025, 0.2, -0.18],
        0.013,
        0.013,
        0.001,
        6
      );
    }
  }
  box(white, [-0.088, 0.156, -0.18], [0.046, 0.011, 0.01]);
  for (let i = 0; i < 5; i++)
    box(
      i === 0 ? glow : slate,
      [0.093 - i * 0.019, 0.078, -0.142],
      [0.012, 0.023, 0.012],
      [0, 0, -0.22]
    );
  // Cross-body webbing and rigid utility pouch at the lower back.
  box(ink, [0.161, 0.086, -0.11], [0.061, 0.27, 0.029], [0.055, -0.5, -0.316], 0.009, 0.002);
  rod(slate, [0.14, 0.07, -0.144], [0.183, 0.207, -0.114], 0.003, 0.003, 0);
  box(carbon, [0.112, 0.025, -0.15], [0.196, 0.108, 0.072], [-0.08, -0.2, -0.16], 0.019, 0.004);
  box(fold, [0.113, 0.051, -0.189], [0.183, 0.036, 0.014], [-0.08, -0.2, -0.16], 0.006);
  box(red, [0.073, 0.022, -0.198], [0.026, 0.088, 0.012], [0, -0.2, -0.16]);
  box(alloy, [0.073, 0.02, -0.208], [0.037, 0.029, 0.009], [0, -0.2, -0.16]);
  box(ink, [0.073, 0.02, -0.212], [0.024, 0.012, 0.01], [0, -0.2, -0.16]);
}

function sleeve({ joint, loft, box, rod, cord }, bones, side, s) {
  joint(bones[side + 'Arm']);
  loft(
    fold,
    [
      [-0.364, 0.055, 0.068, s * 0.005, 0.001],
      [-0.304, 0.087, 0.099, s * 0.007, -0.012],
      [-0.266, 0.083, 0.086, s * 0.013, 0],
      [-0.19, 0.09, 0.108, s * 0.011, 0.007],
      [-0.114, 0.092, 0.097, 0, 0],
    ],
    0.82,
    0.005
  );
  // Asymmetric color blocks make both arms recognizable in motion.
  loft(
    s > 0 ? red : navy,
    [
      [-0.143, 0.102, 0.116, s * 0.007, 0],
      [-0.066, 0.107, 0.119],
      [-0.018, 0.11, 0.123, -s * 0.009, -0.005],
      [0.026, 0.107, 0.116, -s * 0.016, -0.004],
      [0.067, 0.068, 0.078, -s * 0.029, -0.006],
      [0.082, 0.028, 0.041, -s * 0.031, -0.006],
    ],
    0.86,
    0.003
  );
  loft(
    ink,
    [
      [-0.162, 0.1, 0.116, s * 0.008, 0],
      [-0.139, 0.105, 0.118, s * 0.007, 0],
    ],
    0.84,
    0.002
  );
  box(ink, [s * 0.114, -0.08, -0.011], [0.022, 0.109, 0.114], [0, 0, s * 0.014], 0.01);
  box(s > 0 ? shell : red, [s * 0.127, -0.084, -0.011], [0.008, 0.076, 0.095]);
  for (let i = 0; i < 3; i++)
    box(ink, [s * 0.133, -0.078, -0.032 + i * 0.022], [0.008, 0.051, 0.011], [0.41, 0, 0]);
  rod(navy, [s * 0.086, -0.202, 0.071], [s * 0.066, -0.232, -0.07], 0.006, 0.014);
  joint(bones[side + 'Forearm']);
  loft(
    navy,
    [
      [-0.272, 0.052, 0.058],
      [-0.21, 0.072, 0.075, 0, -0.006],
      [-0.144, 0.08, 0.077, s * 0.007, 0.003],
      [-0.102, 0.079, 0.102, -s * 0.004, -0.011],
      [-0.057, 0.087, 0.091, s * 0.003, -0.006],
      [-0.008, 0.082, 0.094, 0, -0.018],
      [0.03, 0.074, 0.073, 0, -0.01],
    ],
    0.84,
    0.005
  );
  box(ink, [s * 0.009, -0.023, -0.094], [0.107, 0.143, 0.036], [0.12, 0, 0], 0.019);
  box(s > 0 ? slate : red, [s * 0.011, -0.028, -0.111], [0.084, 0.099, 0.018], [0.12, 0, 0], 0.008);
  cord(
    shell,
    [
      [s * 0.079, -0.054, 0.031],
      [s * 0.081, -0.114, 0.012],
      [s * 0.067, -0.198, 0.012],
    ],
    0.005
  );
  loft(
    rubber,
    [
      [-0.296, 0.047, 0.055],
      [-0.249, 0.059, 0.062],
      [-0.223, 0.066, 0.069],
    ],
    0.8,
    0.003
  );
  loft(
    s > 0 ? red : slate,
    [
      [-0.261, 0.062, 0.065],
      [-0.241, 0.065, 0.069],
    ],
    0.81,
    0.001
  );
  if (s < 0) {
    box(ink, [-0.06, -0.215, 0], [0.025, 0.103, 0.09], [0, 0, 0.09], 0.012);
    box(glass, [-0.075, -0.214, 0], [0.007, 0.084, 0.067], [0, 0, 0.09]);
    for (let i = 0; i < 3; i++)
      box(
        i === 2 ? red : glow,
        [-0.081, -0.199 - i * 0.016, 0],
        [0.004, 0.006, 0.039 - i * 0.007],
        [0, 0, 0.09],
        0,
        0
      );
  }
}

function hand({ joint, loft, box }, bones, side, s) {
  joint(bones[side + 'Hand']);
  // Knuckles arc gently into the palm. The thumb is opposed and forward.
  loft(
    carbon,
    [
      [-0.099, 0.03, 0.049, 0, 0.002],
      [-0.069, 0.033, 0.054, 0, 0.004],
      [-0.029, 0.029, 0.047, 0, 0.003],
      [0.018, 0.028, 0.037],
    ],
    0.68,
    0.0035,
    8
  );
  box(s > 0 ? red : slate, [s * 0.029, -0.067, 0], [0.011, 0.049, 0.073], [0, 0, 0], 0.005);
}

function fingers({ joint, rod, oval }, bones, side, s, compact, grip) {
  joint(bones[side + 'Hand']);
  if (grip?.side === s) {
    const [x, y] = grip.center;
    for (let i = 0; i < 4; i++) {
      const z = 0.036 - i * 0.024;
      const knuckle = [x + s * 0.027, y - 0.026, z];
      const bend = [x - s * 0.013, y - 0.028, z];
      const tip = [x - s * 0.029, y - 0.002 - i * 0.002, z];
      rod(carbon, [s * 0.005, y + 0.012, z], knuckle, 0.016, 0.014);
      rod(ink, knuckle, bend, 0.014, 0.013);
      rod(skin, bend, tip, 0.013, 0.011);
    }
    rod(ink, [-s * 0.015, -0.027, 0.032], [x, -0.05, 0.049], 0.022, 0.016);
    rod(skin, [x, -0.05, 0.049], [x - s * 0.028, y + 0.011, 0.038], 0.017, 0.014);
    return;
  }
  for (let i = 0; i < 4; i++) {
    const z = 0.038 - i * 0.024,
      length = [0.067, 0.076, 0.069, 0.053][i];
    const base = [s * 0.003, -0.087, z],
      middle = [-s * 0.003, -0.087 - length * 0.58, z + 0.002];
    const tip = [-s * 0.019, -0.087 - length, z + 0.002];
    rod(ink, base, middle, 0.014, 0.011, 0.001);
    rod(skin, middle, tip, 0.011, 0.009, 0.001);
    if (!compact) oval(light, tip, [0.008, 0.009, 0.008], undefined, 0.0008);
  }
  rod(ink, [-s * 0.016, -0.032, 0.029], [-s * 0.032, -0.067, 0.059], 0.021, 0.015);
  rod(skin, [-s * 0.032, -0.067, 0.059], [-s * 0.042, -0.099, 0.057], 0.014, 0.011);
}

function leg({ joint, loft, box, rod }, bones, side, s, compact) {
  joint(bones[side + 'Thigh']);
  loft(
    carbon,
    [
      [-0.48, 0.067, 0.076, 0, 0.004],
      [-0.426, 0.079, 0.092],
      [-0.383, 0.083, 0.099, 0, 0.005],
      [-0.323, 0.097, 0.101, -s * 0.005, 0.013],
      [-0.25, 0.103, 0.108, 0, 0.003],
      [-0.134, 0.113, 0.122, -s * 0.003, -0.006],
      [-0.056, 0.119, 0.129, -s * 0.005, -0.012],
      [0.031, 0.101, 0.105, -s * 0.005, -0.007],
    ],
    0.78,
    0.005
  );
  loft(
    navy,
    [
      [-0.369, 0.087, 0.102, 0, 0.01],
      [-0.333, 0.103, 0.108, 0, 0.01],
    ],
    0.78,
    0.002
  );
  box(
    fold,
    [s * 0.082, -0.228, 0.049],
    [0.069, 0.176, 0.145],
    [0.09, -s * 0.45, s * 0.09],
    0.018,
    0.003
  );
  box(
    ink,
    [s * 0.096, -0.188, 0.058],
    [0.048, 0.055, 0.146],
    [0.09, -s * 0.45, s * 0.09],
    0.006,
    0.003
  );
  box(
    s < 0 ? red : slate,
    [s * 0.115, -0.213, 0.074],
    [0.009, 0.094, 0.034],
    [0.09, -s * 0.45, s * 0.09]
  );
  box(alloy, [s * 0.118, -0.214, 0.075], [0.013, 0.025, 0.04], [0.09, -s * 0.45, s * 0.09]);
  rod(s > 0 ? slate : red, [s * 0.067, -0.126, -0.102], [s * 0.059, -0.303, -0.088], 0.007, 0.005);
  rod(navy, [s * 0.072, -0.365, 0.066], [-s * 0.056, -0.413, 0.076], 0.012, 0.002);
  if (s < 0) {
    box(red, [-0.088, -0.216, -0.112], [0.039, 0.253, 0.009], [0.16, 0.05, -0.168], 0.004);
    box(shell, [-0.107, -0.325, -0.128], [0.04, 0.012, 0.012], [0.16, 0.05, -0.168]);
  }
  joint(bones[side + 'Shin']);
  loft(
    navy,
    [
      [-0.41, 0.056, 0.06, 0, -0.003],
      [-0.366, 0.067, 0.072, s * 0.003, -0.009],
      [-0.294, 0.065, 0.083, 0, -0.012],
      [-0.21, 0.076, 0.093, s * 0.005, -0.015],
      [-0.167, 0.086, 0.105, 0, -0.017],
      [-0.085, 0.074, 0.088, 0, -0.004],
      [-0.016, 0.078, 0.086, 0, 0.005],
      [0.034, 0.068, 0.074, 0, 0.005],
    ],
    0.74,
    0.005
  );
  box(ink, [0, -0.032, 0.082], [0.119, 0.15, 0.041], [0.055, 0, 0], 0.019, 0.003);
  box(fold, [0, -0.037, 0.102], [0.096, 0.12, 0.023], [0.055, 0, 0], 0.014, 0.002);
  for (let i = 0; i < 3; i++)
    box(
      s > 0 ? red : slate,
      [0, -0.011 - i * 0.019, 0.115],
      [0.07 - i * 0.01, 0.006, 0.005],
      [0.09, 0, s * 0.08],
      0,
      0
    );
  rod(fold, [-s * 0.049, -0.184, -0.097], [s * 0.065, -0.138, -0.078], 0.012, 0.003);
  for (let i = 0; i < 2; i++)
    box(
      i ? slate : shell,
      [0, -0.216 - i * 0.022, -0.109],
      [0.088, 0.009, 0.011],
      [-0.17, 0, s * 0.19],
      0,
      0
    );
  loft(
    carbon,
    [
      [-0.404, 0.061, 0.067, 0, -0.004],
      [-0.353, 0.073, 0.078, 0, -0.01],
    ],
    0.76,
    0.002
  );
  loft(
    s > 0 ? glow : red,
    [
      [-0.35, 0.071, 0.079, 0, -0.01],
      [-0.334, 0.073, 0.083, 0, -0.01],
    ],
    0.85,
    0.001
  );
  joint(bones[side + 'Foot']);
  // Offset toe and nested sole layers keep both soles at world y=0 in the rest pose.
  loft(
    rubber,
    [
      [-0.12, 0.083, 0.158, 0, 0.058],
      [-0.103, 0.09, 0.171, 0, 0.058],
      [-0.086, 0.091, 0.172, 0, 0.058],
    ],
    0.58,
    0.003
  );
  loft(
    shell,
    [
      [-0.097, 0.092, 0.171, 0, 0.058],
      [-0.063, 0.092, 0.171, 0, 0.058],
      [-0.056, 0.088, 0.16, 0, 0.056],
    ],
    0.54,
    0.002
  );
  loft(
    red,
    [
      [-0.061, 0.087, 0.161, 0, 0.056],
      [-0.042, 0.085, 0.159, 0, 0.055],
    ],
    0.63,
    0.002
  );
  loft(
    white,
    [
      [-0.047, 0.084, 0.154, 0, 0.055],
      [-0.019, 0.084, 0.147, 0, 0.051],
      [0.009, 0.078, 0.111, 0, 0.02],
      [0.053, 0.074, 0.087, 0, -0.005],
      [0.092, 0.072, 0.082, 0, -0.007],
    ],
    0.65,
    0.004
  );
  loft(
    ink,
    [
      [0.064, 0.077, 0.089, 0, -0.005],
      [0.092, 0.078, 0.089, 0, -0.005],
      [0.104, 0.067, 0.077, 0, -0.005],
    ],
    0.75,
    0.002
  );
  box(carbon, [0, 0.027, 0.084], [0.091, 0.04, 0.167], [0.64, 0, 0], 0.009);
  for (let i = 0; i < 4; i++) {
    const z = 0.138 - i * 0.024,
      y = 0.009 + i * 0.018;
    rod(
      i === 3 ? glow : shell,
      [-0.047, y, z],
      [0.047, y + 0.006, z - 0.004],
      0.005,
      0.005,
      0.001,
      6
    );
  }
  for (const k of sides) {
    box(ink, [k * 0.079, 0.006, 0.012], [0.014, 0.07, 0.129], [0.14, 0, 0], 0.004);
    rod(red, [k * 0.089, 0.024, -0.042], [k * 0.09, -0.017, 0.059], 0.009, 0.008);
    rod(glow, [k * 0.091, -0.017, 0.058], [k * 0.087, 0.008, 0.093], 0.007, 0.004);
  }
  box(red, [0, 0.017, -0.094], [0.113, 0.124, 0.024], [0, 0, 0], 0.01);
  box(ink, [0, 0.084, -0.096], [0.038, 0.071, 0.014], [-0.17, 0, 0]);
  box(glow, [0, 0.004, -0.108], [0.086, 0.017, 0.008]);
  if (!compact)
    for (let i = 0; i < 5; i++)
      box(fold, [0, -0.119, -0.061 + i * 0.057], [0.119, 0.002, 0.018], [0, s * 0.23, 0], 0, 0);
}

// Each vertex in this rig belongs to one joint. Evaluate just the vertical
// row of its skin transform on contact, so a thick jacket or a backpack can
// support the body without a physics engine or an extra skinned mesh.
function groundContact(root, bones) {
  const meshes = [root.getObjectByName('Runner'), root.getObjectByName('Outfit')];
  const { bones: joints, boneInverses } = meshes[0].skeleton;
  const rows = new Float64Array(joints.length * 4);
  const transform = new T.Matrix4();
  return function settle(floorY, rebound = 0) {
    root.updateMatrixWorld(true);
    for (let j = 0; j < joints.length; j++) {
      const m = transform.multiplyMatrices(joints[j].matrixWorld, boneInverses[j]).elements;
      rows[j * 4] = m[1];
      rows[j * 4 + 1] = m[5];
      rows[j * 4 + 2] = m[9];
      rows[j * 4 + 3] = m[13];
    }
    let lowest = Infinity;
    for (const mesh of meshes) {
      const { position, skinIndex } = mesh.geometry.attributes;
      const p = position.array,
        ids = skinIndex.array;
      for (let i = 0, j = 0; i < p.length; i += 3, j += 4) {
        const k = ids[j] * 4;
        const y = p[i] * rows[k] + p[i + 1] * rows[k + 1] + p[i + 2] * rows[k + 2] + rows[k + 3];
        if (y < lowest) lowest = y;
      }
    }
    bones.hips.position.y += floorY + 0.006 + rebound - lowest;
  };
}

// The caller owns posing, frame scheduling, lighting and scene attachment.
export function createRunner({ compact = false, invalidate } = {}) {
  const root = new T.Group();
  root.name = 'nauatdev';
  const bones = makeBones(root);
  const kit = tailor(bones, compact, invalidate);
  kit.joint(bones.hips);
  kit.loft(
    carbon,
    [
      [-0.128, 0.103, 0.078, 0, -0.012],
      [-0.066, 0.215, 0.124, 0, -0.011],
      [0.031, 0.211, 0.121],
      [0.072, 0.19, 0.12],
    ],
    0.77
  );
  kit.joint(bones.torso);
  neck(kit);
  kit.joint(bones.head);
  buildHead(kit, compact);
  for (const s of sides) {
    const side = s > 0 ? 'left' : 'right';
    hand(kit, bones, side, s);
    leg(kit, bones, side, s, compact);
  }
  const runner = kit.finishRig(root, (index) => {
    for (const s of sides)
      fingers(kit, bones, s > 0 ? 'left' : 'right', s, compact, toolGrips[index]);
    kit.joint(bones.torso);
    if (index) return buildOutfit(kit, bones, index);
    buildJacket(kit, compact);
    for (const s of sides) sleeve(kit, bones, s > 0 ? 'left' : 'right', s);
  });
  runner.setRole(pilots[0]);
  runner.settle = groundContact(root, bones);
  return runner;
}
