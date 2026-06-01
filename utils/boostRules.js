const BOOST_RULES = {
  "hot-vacancy": {
    canBoost: true,
    boostLevel: 3,
    featuredTag: "Hot",
    boostDays: 30,
  },
  classified: {
    canBoost: true,
    boostLevel: 2,
    featuredTag: "Featured",
    boostDays: 15,
  },
  standard: {
    canBoost: false,
    boostLevel: 0,
    featuredTag: "",
    boostDays: 0,
  },
};

module.exports = BOOST_RULES;