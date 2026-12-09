// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_16_split_duplicate_addr
package z_16_split_duplicate_addr

import (
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gpolnft/vaultflow"
)

func main(cur realm) {
	creator := testutils.TestAddress("creator")
	a := testutils.TestAddress("recA")
	testing.SetRealm(testing.NewUserRealm(creator))
	testing.SetOriginCaller(creator)
	vaultflow.CreateSplit(cross(cur), "Dup Split", string(a)+","+string(a), "5000,5000")
}

// Error:
// vaultflow: duplicate recipient address in split
