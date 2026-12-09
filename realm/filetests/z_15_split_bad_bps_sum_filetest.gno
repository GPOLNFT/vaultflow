// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_15_split_bad_bps_sum
package z_15_split_bad_bps_sum

import (
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gpolnft/vaultflow"
)

func main(cur realm) {
	creator := testutils.TestAddress("creator")
	a := testutils.TestAddress("recA")
	b := testutils.TestAddress("recB")
	testing.SetRealm(testing.NewUserRealm(creator))
	testing.SetOriginCaller(creator)
	vaultflow.CreateSplit(cross(cur), "Bad Split", string(a)+","+string(b), "6000,3000")
}

// Error:
// vaultflow: basis points must sum to 10000 (got 9000)
