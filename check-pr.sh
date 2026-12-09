HEAD="${HEAD:-module-develop/datepick}"
BASE="${BASE:-develop}"
HAS_DEVELOP="${HAS_DEVELOP:-true}"
# Local mirror of the script in .github/workflows/check-pr.yml: edit both.
# HEAD, BASE and HAS_DEVELOP (does the repo have a develop branch?) come from
# env, with the defaults above:
#   HEAD=feature/x BASE=v2 HAS_DEVELOP=false pnpm pr:check
# The whole table: `node --test tests/check-pr.test.ts`. Cases for the version branches:
#   feature/x → v2 ✅   develop → v2 ❌   v2 → main ❌   v2 → develop ❌

echo "HEAD: $HEAD"
echo "BASE: $BASE"

# 1. Validate branch naming
if [[
"$HEAD" != "main" &&
"$HEAD" != "develop" &&
"$HEAD" != "acceptance" &&
"$HEAD" != hotfix/* &&
"$HEAD" != feature/* &&
"$HEAD" != release/* &&
"$HEAD" != dependabot/* &&
"$HEAD" != module-develop/* &&
"$HEAD" != module-feature/* &&
! "$HEAD" =~ ^v[0-9]+$ &&
! "$HEAD" =~ ^revert-[0-9]+-(main|develop|acceptance)$ &&
! "$HEAD" =~ ^revert-[0-9]+-(hotfix|feature|release|dependabot|module-develop|module-feature)/
]]; then
    echo "❌ Branch name '$HEAD' is not allowed."
    exit 1
fi

# 2. Merge rules

# feature/*, hotfix/* → v2, v3, ... (version branches of this repo; a
# version branch itself never merges anywhere)
if [[ "$BASE" =~ ^v[0-9]+$ ]]; then
if [[
    "$HEAD" == feature/* ||
    "$HEAD" == hotfix/* ||
    "$HEAD" =~ ^revert-[0-9]+-(feature|hotfix)/
]]; then
    echo "✅ Merge allowed: $HEAD → $BASE"
    exit 0
else
    echo "❌ Merge not allowed: $HEAD → $BASE"
    exit 1
fi
fi

# hotfix/*, release/*, develop → main. A repo without develop (a config
# package) merges feature/* and dependabot/* into main as well.
if [[ "$BASE" == "main" ]]; then
if [[
    "$HEAD" == hotfix/* ||
    "$HEAD" == release/* ||
    "$HEAD" == "develop" ||
    "$HEAD" =~ ^revert-[0-9]+-(hotfix|release)/ ||
    "$HEAD" =~ ^revert-[0-9]+-develop$ ||
    ( "$HAS_DEVELOP" != "true" && ( "$HEAD" == feature/* || "$HEAD" == dependabot/* || "$HEAD" =~ ^revert-[0-9]+-(feature|dependabot)/ ) )
]]; then
    echo "✅ Merge allowed: $HEAD → main"
    exit 0
else
    echo "❌ Merge not allowed: $HEAD → main"
    exit 1
fi
fi

# feature/*, dependabot/*, module-develop/*, main → develop
if [[ "$BASE" == "develop" ]]; then
if [[
    "$HEAD" == feature/* ||
    "$HEAD" == dependabot/* ||
    "$HEAD" == module-develop/* ||
    "$HEAD" == "main" ||
    "$HEAD" =~ ^revert-[0-9]+-(feature|dependabot|module-develop)/ ||
    "$HEAD" =~ ^revert-[0-9]+-main$
]]; then
    echo "✅ Merge allowed: $HEAD → develop"
    exit 0
else
    echo "❌ Merge not allowed: $HEAD → develop"
    exit 1
fi
fi

# module-feature/* → module-develop/*
if [[ "$BASE" == module-develop/* ]]; then
if [[ "$HEAD" == module-feature/* || "$HEAD" =~ ^revert-[0-9]+-module-feature/ ]]; then
    echo "✅ Merge allowed: $HEAD → $BASE"
    exit 0
else
    echo "❌ Merge not allowed: $HEAD → $BASE"
    exit 1
fi
fi

# develop → release/*
if [[ "$BASE" == release/* ]]; then
if [[ "$HEAD" == "develop" || "$HEAD" =~ ^revert-[0-9]+-develop$ ]]; then
    echo "✅ Merge allowed: $HEAD → $BASE"
    exit 0
else
    echo "❌ Merge not allowed: $HEAD → $BASE"
    exit 1
fi
fi

# develop → acceptance
if [[ "$BASE" == "acceptance" ]]; then
if [[ "$HEAD" == "develop" || "$HEAD" =~ ^revert-[0-9]+-develop$ ]]; then
    echo "✅ Merge allowed: $HEAD → acceptance"
    exit 0
else
    echo "❌ Merge not allowed: $HEAD → acceptance"
    exit 1
fi
fi

# Stacked PRs (GitHub stacks target the parent branch, not an
# integration branch). The stack retargets the child to develop/main
# once the parent merges, and the rules above apply then.

# feature/* → feature/*
if [[ "$BASE" == feature/* ]]; then
if [[ "$HEAD" == feature/* || "$HEAD" =~ ^revert-[0-9]+-feature/ ]]; then
    echo "✅ Merge allowed (stacked PR): $HEAD → $BASE"
    exit 0
else
    echo "❌ Merge not allowed: $HEAD → $BASE"
    exit 1
fi
fi

# hotfix/* → hotfix/*
if [[ "$BASE" == hotfix/* ]]; then
if [[ "$HEAD" == hotfix/* || "$HEAD" =~ ^revert-[0-9]+-hotfix/ ]]; then
    echo "✅ Merge allowed (stacked PR): $HEAD → $BASE"
    exit 0
else
    echo "❌ Merge not allowed: $HEAD → $BASE"
    exit 1
fi
fi

# module-feature/* → module-feature/*
if [[ "$BASE" == module-feature/* ]]; then
if [[ "$HEAD" == module-feature/* || "$HEAD" =~ ^revert-[0-9]+-module-feature/ ]]; then
    echo "✅ Merge allowed (stacked PR): $HEAD → $BASE"
    exit 0
else
    echo "❌ Merge not allowed: $HEAD → $BASE"
    exit 1
fi
fi

echo "❌ Merge not allowed: $HEAD → $BASE"
exit 1